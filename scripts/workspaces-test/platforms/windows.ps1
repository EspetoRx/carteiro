param(
  [int]$ApplicationPid,
  [string]$Operation,
  [string]$NamesJsonBase64,
  [string]$MenusJsonBase64,
  [string]$EntriesJsonBase64,
  [string]$WorkspaceNameBase64,
  [string]$Kind,
  [string]$Path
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
  public static extern IntPtr SetFocus(IntPtr window);
  [DllImport("user32.dll")]
  public static extern IntPtr GetFocus();
}
'@
$root = [System.Windows.Automation.AutomationElement]::RootElement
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
  $deadline = [DateTime]::UtcNow.AddSeconds(10)
  $dialog = $null
  while (-not $dialog -and [DateTime]::UtcNow -lt $deadline) {
    foreach ($item in $root.FindAll($scope, $pidCondition)) {
      if ($item.Current.ClassName -eq "#32770") { $dialog = $item; break }
    }
    if (-not $dialog) { Start-Sleep -Milliseconds 100 }
  }
  if (-not $dialog) { throw "Native file dialog not found for PID $ApplicationPid" }
  function Find-Id($id) {
    return $dialog.FindFirst($scope, [System.Windows.Automation.PropertyCondition]::new(
      [System.Windows.Automation.AutomationElement]::AutomationIdProperty, $id))
  }
  $handle = [IntPtr]$dialog.Current.NativeWindowHandle
  if ($handle -eq [IntPtr]::Zero) { throw "Native $Kind dialog has no window handle" }
  function Activate($element) {
    if (-not $element) { throw "Native dialog action button not found" }
    $pattern = $element.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
    $pattern.Invoke()
  }
  if (-not $Path) {
    if (-not [WorkspaceNativeMenu]::PostMessage($handle, 0x0010, [UIntPtr]::Zero, [IntPtr]::Zero)) {
      throw [System.ComponentModel.Win32Exception]::new([Runtime.InteropServices.Marshal]::GetLastWin32Error())
    }
  } else {
    $field = Find-Id "1001"
    $namedField = $field
    if (-not $field -and $Kind -eq "directory") { $namedField = Find-Id "1152" }
    if (-not $namedField) { throw "Native file-name input not found" }
    $editCondition = [System.Windows.Automation.PropertyCondition]::new(
      [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
      [System.Windows.Automation.ControlType]::Edit)
    $candidates = @()
    if ($namedField) { $candidates += $namedField }
    $candidates += @($namedField.FindAll($scope, $editCondition))
    $candidates += @($dialog.FindAll($scope, $editCondition))
    $focused = $false
    foreach ($candidate in $candidates) {
      $candidateHandle = [IntPtr]$candidate.Current.NativeWindowHandle
      if ($candidateHandle -ne [IntPtr]::Zero) {
        [void][WorkspaceNativeMenu]::SetFocus($candidateHandle)
        $focused = [WorkspaceNativeMenu]::GetFocus() -eq $candidateHandle
      }
      if (-not $focused -and $candidate.Current.IsKeyboardFocusable) {
        try {
          $candidate.SetFocus()
          $focused = $true
        } catch {
          $focused = $false
        }
      }
      if ($focused) { break }
    }
    if (-not $focused) {
      $controls = @($candidates | ForEach-Object {
        "id='$($_.Current.AutomationId)' name='$($_.Current.Name)' class='$($_.Current.ClassName)' hwnd=$($_.Current.NativeWindowHandle)"
      })
      throw "Could not focus native folder path input. Candidates: $($controls -join ' | ')"
    }
    [System.Windows.Forms.SendKeys]::SendWait("^a")
    $escapedPath = $Path.Replace("{", "{{}").Replace("}", "{}}")
    foreach ($character in @("+", "^", "%", "~", "(", ")", "[", "]")) {
      $escapedPath = $escapedPath.Replace($character, "{$character}")
    }
    [System.Windows.Forms.SendKeys]::SendWait($escapedPath)
    [System.Windows.Forms.SendKeys]::SendWait("{ENTER}")
    Start-Sleep -Milliseconds 250
    if (-not [WorkspaceNativeMenu]::PostMessage($handle, 0x0111, [UIntPtr]::new([uint32]1), [IntPtr]::Zero)) {
      throw [System.ComponentModel.Win32Exception]::new([Runtime.InteropServices.Marshal]::GetLastWin32Error())
    }
  }
  $deadline = [DateTime]::UtcNow.AddSeconds(10)
  while ([WorkspaceNativeMenu]::IsWindow($handle) -and [DateTime]::UtcNow -lt $deadline) {
    Start-Sleep -Milliseconds 100
  }
  $open = [WorkspaceNativeMenu]::IsWindow($handle)
  if ($open) { throw "Native $Kind dialog did not close after confirmation/cancellation" }
} else { throw "Unknown native workspace test operation: $Operation" }
