param(
  [int]$ApplicationPid,
  [string]$Operation,
  [string]$NamesJsonBase64,
  [string]$MenusJsonBase64,
  [string]$EntriesJsonBase64,
  [string]$WorkspaceNameBase64,
  [string]$Kind,
  [string]$Path,
  [string]$DismissMethod = "escape"
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName System.Windows.Forms
Add-Type @'
using System;
using System.Text;
using System.Runtime.InteropServices;

public static class WorkspaceNativeMenu {
  public delegate bool EnumWindowsCallback(IntPtr window, IntPtr parameter);
  [DllImport("user32.dll")]
  [return: MarshalAs(UnmanagedType.Bool)]
  public static extern bool EnumWindows(EnumWindowsCallback callback, IntPtr parameter);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int GetClassName(IntPtr window, StringBuilder className, int capacity);
  [DllImport("user32.dll")]
  public static extern IntPtr GetWindow(IntPtr window, uint command);
  [DllImport("user32.dll")]
  public static extern uint GetWindowThreadProcessId(IntPtr window, out uint processId);
  [DllImport("user32.dll")]
  public static extern IntPtr GetMenu(IntPtr window);
  [DllImport("user32.dll")]
  public static extern IntPtr GetSubMenu(IntPtr menu, int position);
  [DllImport("user32.dll")]
  public static extern int GetMenuItemCount(IntPtr menu);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int GetMenuString(IntPtr menu, uint item, StringBuilder text, int capacity, uint flags);
  [DllImport("user32.dll", SetLastError = true)]
  public static extern uint GetMenuState(IntPtr menu, uint item, uint flags);
  [DllImport("user32.dll", SetLastError = true)]
  public static extern uint GetMenuItemID(IntPtr menu, int position);
  [DllImport("user32.dll", SetLastError = true)]
  [return: MarshalAs(UnmanagedType.Bool)]
  public static extern bool PostMessage(IntPtr window, uint message, UIntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll", SetLastError = true)]
  public static extern IntPtr SendMessage(IntPtr window, uint message, UIntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")]
  [return: MarshalAs(UnmanagedType.Bool)]
  public static extern bool IsWindow(IntPtr window);
  [DllImport("user32.dll")]
  [return: MarshalAs(UnmanagedType.Bool)]
  public static extern bool SetForegroundWindow(IntPtr window);
  public static IntPtr FindFileDialog(IntPtr owner, uint processId) {
    IntPtr found = IntPtr.Zero;
    EnumWindowsCallback callback = (window, parameter) => {
      StringBuilder className = new StringBuilder(256);
      GetClassName(window, className, className.Capacity);
      if (className.ToString() != "#32770") return true;
      uint candidateProcessId;
      GetWindowThreadProcessId(window, out candidateProcessId);
      if (candidateProcessId == processId || GetWindow(window, 4) == owner) {
        found = window;
        return false;
      }
      return true;
    };
    EnumWindows(callback, IntPtr.Zero);
    GC.KeepAlive(callback);
    return found;
  }
}
'@
$scope = [System.Windows.Automation.TreeScope]::Descendants
$utf8 = [System.Text.Encoding]::UTF8

function Read-JsonBase64([string]$value) {
  $json = $utf8.GetString([Convert]::FromBase64String($value))
  return ConvertFrom-Json -InputObject $json
}

function Get-WindowAndMenu {
  $process = Get-Process -Id $ApplicationPid -ErrorAction Stop
  $window = $process.MainWindowHandle
  if ($window -eq [IntPtr]::Zero) { throw "No native application window for PID $ApplicationPid." }
  $menu = [WorkspaceNativeMenu]::GetMenu($window)
  if ($menu -eq [IntPtr]::Zero) { throw "No native menu attached to window for PID $ApplicationPid." }
  return @{ Window = $window; Menu = $menu }
}

function Get-MenuLabel([IntPtr]$menu, [int]$position) {
  $text = [System.Text.StringBuilder]::new(1024)
  [void][WorkspaceNativeMenu]::GetMenuString($menu, [uint32]$position, $text, $text.Capacity, 0x0400)
  return $text.ToString().Split("`t")[0].Replace("&", "").Trim()
}

function Find-MenuItem([IntPtr]$menu, [string[]]$names) {
  $count = [WorkspaceNativeMenu]::GetMenuItemCount($menu)
  $labels = @()
  for ($position = 0; $position -lt $count; $position++) {
    $label = Get-MenuLabel $menu $position
    $labels += "[$position] $label"
    foreach ($name in $names) {
      if ([string]::Equals($name.Trim(), $label, [StringComparison]::OrdinalIgnoreCase)) {
        return @{ Position = $position; Label = $label }
      }
    }
  }
  throw "Native menu item not found: $($names -join ', '). Actual menu items: $($labels -join ' | ')"
}

function Invoke-MenuItem([IntPtr]$window, [IntPtr]$menu, [int]$position) {
  $state = [WorkspaceNativeMenu]::GetMenuState($menu, [uint32]$position, 0x0400)
  if ($state -eq [uint32]::MaxValue) { throw "Could not read native menu item state at position $position." }
  if (($state -band 0x0803) -ne 0) { throw "Native menu item is missing, disabled, or a separator at position $position." }
  $commandId = [WorkspaceNativeMenu]::GetMenuItemID($menu, $position)
  if ($commandId -eq [uint32]::MaxValue) { throw "Native menu item at position $position has no command ID." }
  if (-not [WorkspaceNativeMenu]::PostMessage($window, 0x0111, [UIntPtr]::new($commandId), [IntPtr]::Zero)) {
    throw [System.ComponentModel.Win32Exception]::new([Runtime.InteropServices.Marshal]::GetLastWin32Error())
  }
}

function Set-NativeFileDialogPath([IntPtr]$handle, [string]$value) {
  [System.Windows.Forms.SendKeys]::SendWait("%n")
  [System.Windows.Forms.SendKeys]::SendWait("^a")
  $escapedPath = $value.Replace("{", "{{}").Replace("}", "{}}")
  foreach ($character in @("+", "^", "%", "~", "(", ")", "[", "]")) {
    $escapedPath = $escapedPath.Replace($character, "{$character}")
  }
  [System.Windows.Forms.SendKeys]::SendWait($escapedPath)
}

function Invoke-NativeFileDialogAccept([IntPtr]$handle, [string]$kind) {
  $dialog = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
  $buttons = $dialog.FindAll($scope,
    [System.Windows.Automation.PropertyCondition]::new(
      [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
      [System.Windows.Automation.ControlType]::Button))
  $acceptName = if ($kind -eq "save") {
    "^(save|guardar|salvar|enregistrer|speichern)$"
  } else {
    "^(open|abrir|ouvrir|offnen)$"
  }
  $button = $null
  foreach ($candidate in $buttons) {
    if ($candidate.Current.AutomationId -eq "1" -or $candidate.Current.Name -match $acceptName) {
      $button = $candidate
      break
    }
  }
  if ($button) {
    $pattern = $null
    if ($button.TryGetCurrentPattern(
        [System.Windows.Automation.InvokePattern]::Pattern, [ref]$pattern)) {
      $pattern.Invoke()
      return
    }
  }
  if (-not [WorkspaceNativeMenu]::PostMessage($handle, 0x0111, [UIntPtr]::new([uint32]1), [IntPtr]::Zero)) {
    throw [System.ComponentModel.Win32Exception]::new([Runtime.InteropServices.Marshal]::GetLastWin32Error())
  }
}

$pidCondition = [System.Windows.Automation.PropertyCondition]::new(
  [System.Windows.Automation.AutomationElement]::ProcessIdProperty, $ApplicationPid)
$menuCondition = [System.Windows.Automation.AndCondition]::new($pidCondition,
  [System.Windows.Automation.PropertyCondition]::new(
    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
    [System.Windows.Automation.ControlType]::MenuItem))

if ($Operation -eq "dismiss-menu") {
  $target = Get-WindowAndMenu
  [void][WorkspaceNativeMenu]::SendMessage($target.Window, 0x001F, [UIntPtr]::Zero, [IntPtr]::Zero)
} elseif ($Operation -eq "menu" -or $Operation -eq "check-menu") {
  $target = Get-WindowAndMenu
  $menuNames = Read-JsonBase64 $MenusJsonBase64
  $menuItem = Find-MenuItem -menu $target.Menu -names $menuNames
  $workspaceMenu = [WorkspaceNativeMenu]::GetSubMenu($target.Menu, $menuItem.Position)
  if ($workspaceMenu -eq [IntPtr]::Zero) { throw "Native Workspace menu is not a submenu." }
  if ($Operation -eq "menu") {
    $actionNames = Read-JsonBase64 $NamesJsonBase64
    $action = Find-MenuItem -menu $workspaceMenu -names $actionNames
    $actionSubmenu = [WorkspaceNativeMenu]::GetSubMenu($workspaceMenu, $action.Position)
    if ($actionSubmenu -ne [IntPtr]::Zero) {
      if (-not $WorkspaceNameBase64) { throw "Workspace name is required for native submenu action." }
      $workspaceName = [string](Read-JsonBase64 $WorkspaceNameBase64)
      $workspace = Find-MenuItem -menu $actionSubmenu -names @($workspaceName)
      Invoke-MenuItem $target.Window $actionSubmenu $workspace.Position
    } else {
      Invoke-MenuItem $target.Window $workspaceMenu $action.Position
    }
  } else {
    foreach ($entry in (Read-JsonBase64 $EntriesJsonBase64)) {
      $item = Find-MenuItem -menu $workspaceMenu -names $entry.names
      $state = [WorkspaceNativeMenu]::GetMenuState($workspaceMenu, [uint32]$item.Position, 0x0400)
      if ($state -eq [uint32]::MaxValue) { throw "Could not read native menu item state: $($item.Label)" }
      $enabled = ($state -band 0x0803) -eq 0
      if ($enabled -ne [bool]$entry.enabled) {
        throw "Wrong native menu availability: $($item.Label)"
      }
    }
  }
} elseif ($Operation -eq "dialog") {
  Write-Output "dialog: locating owner window"
  $process = Get-Process -Id $ApplicationPid -ErrorAction Stop
  $owner = $process.MainWindowHandle
  if ($owner -eq [IntPtr]::Zero) { throw "No native application window for PID $ApplicationPid." }
  $deadline = [DateTime]::UtcNow.AddSeconds(10)
  $handle = [IntPtr]::Zero
  while ($handle -eq [IntPtr]::Zero -and [DateTime]::UtcNow -lt $deadline) {
    $handle = [WorkspaceNativeMenu]::FindFileDialog($owner, [uint32]$ApplicationPid)
    if ($handle -eq [IntPtr]::Zero) { Start-Sleep -Milliseconds 100 }
  }
  if ($handle -eq [IntPtr]::Zero) { throw "Native file dialog not found for PID $ApplicationPid" }
  if (-not [WorkspaceNativeMenu]::SetForegroundWindow($handle)) {
    throw "Could not activate the native $Kind dialog."
  }
  Start-Sleep -Milliseconds 150
  if ($Path -and $Kind -ne "directory") {
    Set-NativeFileDialogPath $handle $Path
    Invoke-NativeFileDialogAccept $handle $Kind
  } elseif (-not $Path) {
    if ($DismissMethod -eq "close") {
      if (-not [WorkspaceNativeMenu]::PostMessage($handle, 0x0010, [UIntPtr]::Zero, [IntPtr]::Zero)) {
        throw [System.ComponentModel.Win32Exception]::new([Runtime.InteropServices.Marshal]::GetLastWin32Error())
      }
    } elseif ($DismissMethod -eq "cancel") {
      $dialog = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
      $buttons = $dialog.FindAll($scope,
        [System.Windows.Automation.PropertyCondition]::new(
          [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
          [System.Windows.Automation.ControlType]::Button))
      $cancelButton = $null
      foreach ($candidate in $buttons) {
        if ($candidate.Current.AutomationId -eq "2" -or
            $candidate.Current.Name -match "^(cancel|annuler|abbrechen|cancelar)$") {
          $cancelButton = $candidate
          break
        }
      }
      if (-not $cancelButton) { throw "Native file dialog Cancel button was not found." }
      $pattern = $null
      if (-not $cancelButton.TryGetCurrentPattern(
          [System.Windows.Automation.InvokePattern]::Pattern, [ref]$pattern)) {
        throw "Native file dialog Cancel button cannot be invoked."
      }
      $pattern.Invoke()
    } else {
      [System.Windows.Forms.SendKeys]::SendWait("{ESC}")
    }
    $deadline = [DateTime]::UtcNow.AddSeconds(2)
    while ([WorkspaceNativeMenu]::IsWindow($handle) -and [DateTime]::UtcNow -lt $deadline) {
      Start-Sleep -Milliseconds 100
    }
    if ([WorkspaceNativeMenu]::IsWindow($handle)) {
      if (-not [WorkspaceNativeMenu]::PostMessage($handle, 0x0111, [UIntPtr]::new([uint32]2), [IntPtr]::Zero)) {
        throw [System.ComponentModel.Win32Exception]::new([Runtime.InteropServices.Marshal]::GetLastWin32Error())
      }
      $deadline = [DateTime]::UtcNow.AddSeconds(2)
      while ([WorkspaceNativeMenu]::IsWindow($handle) -and [DateTime]::UtcNow -lt $deadline) {
        Start-Sleep -Milliseconds 100
      }
    }
    if ([WorkspaceNativeMenu]::IsWindow($handle)) {
      if (-not [WorkspaceNativeMenu]::PostMessage($handle, 0x0010, [UIntPtr]::Zero, [IntPtr]::Zero)) {
        throw [System.ComponentModel.Win32Exception]::new([Runtime.InteropServices.Marshal]::GetLastWin32Error())
      }
    }
  } else {
    [System.Windows.Forms.SendKeys]::SendWait("%n")
    [System.Windows.Forms.SendKeys]::SendWait("^a")
    $escapedPath = $Path.Replace("{", "{{}").Replace("}", "{}}")
    foreach ($character in @("+", "^", "%", "~", "(", ")", "[", "]")) {
      $escapedPath = $escapedPath.Replace($character, "{$character}")
    }
    [System.Windows.Forms.SendKeys]::SendWait($escapedPath)
    [System.Windows.Forms.SendKeys]::SendWait("{ENTER}")
  }
  if ($Path) {
    $pathResolutionWait = if ($Kind -eq "directory") { 500 } else { 4000 }
    $deadline = [DateTime]::UtcNow.AddMilliseconds($pathResolutionWait)
    while ([WorkspaceNativeMenu]::IsWindow($handle) -and [DateTime]::UtcNow -lt $deadline) {
      Start-Sleep -Milliseconds 100
    }
  }
  if ([WorkspaceNativeMenu]::IsWindow($handle) -and $Path -and $Kind -eq "directory") {
    if ($Kind -eq "directory") {
      [System.Windows.Forms.SendKeys]::SendWait("%n")
      [System.Windows.Forms.SendKeys]::SendWait("^a")
      [System.Windows.Forms.SendKeys]::SendWait("{BACKSPACE}")
      [System.Windows.Forms.SendKeys]::SendWait("{ENTER}")
      $deadline = [DateTime]::UtcNow.AddSeconds(5)
      while ([WorkspaceNativeMenu]::IsWindow($handle) -and [DateTime]::UtcNow -lt $deadline) {
        Start-Sleep -Milliseconds 100
      }
    } else {
      $confirmationKeys = if ($Kind -eq "save") { @("%s", "%o") }
      else { @("%o", "%s") }
      foreach ($confirmationKey in $confirmationKeys) {
        if (-not [WorkspaceNativeMenu]::IsWindow($handle)) { break }
        [System.Windows.Forms.SendKeys]::SendWait($confirmationKey)
        $deadline = [DateTime]::UtcNow.AddSeconds(2)
        while ([WorkspaceNativeMenu]::IsWindow($handle) -and [DateTime]::UtcNow -lt $deadline) {
          Start-Sleep -Milliseconds 100
        }
      }
    }
    if ($Kind -eq "directory" -and [WorkspaceNativeMenu]::IsWindow($handle)) {
      if (-not [WorkspaceNativeMenu]::PostMessage($handle, 0x0111, [UIntPtr]::new([uint32]1), [IntPtr]::Zero)) {
        throw [System.ComponentModel.Win32Exception]::new([Runtime.InteropServices.Marshal]::GetLastWin32Error())
      }
      $deadline = [DateTime]::UtcNow.AddSeconds(3)
      while ([WorkspaceNativeMenu]::IsWindow($handle) -and [DateTime]::UtcNow -lt $deadline) {
        Start-Sleep -Milliseconds 100
      }
    }
  }
  $deadline = [DateTime]::UtcNow.AddSeconds(1)
  while ([WorkspaceNativeMenu]::IsWindow($handle) -and [DateTime]::UtcNow -lt $deadline) {
    Start-Sleep -Milliseconds 100
  }
  $open = [WorkspaceNativeMenu]::IsWindow($handle)
  if ($open) { throw "Native $Kind dialog did not close after its keyboard action." }
} else { throw "Unknown native workspace test operation: $Operation" }
