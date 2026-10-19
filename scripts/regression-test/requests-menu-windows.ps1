param(
  [Parameter(Mandatory = $true)][ValidateRange(1, 2147483647)][int]$ApplicationPid,
  [Parameter(Mandatory = $true)][string]$MenuName,
  [Parameter(Mandatory = $true)][ValidateRange(0, 3)][int]$ItemIndex
)

$ErrorActionPreference = "Stop"
Add-Type @'
using System;
using System.Text;
using System.Runtime.InteropServices;

public static class RequestsMenuWindow {
  [DllImport("user32.dll")]
  public static extern IntPtr GetMenu(IntPtr window);
  [DllImport("user32.dll")]
  public static extern IntPtr GetSubMenu(IntPtr menu, int index);
  [DllImport("user32.dll")]
  public static extern int GetMenuItemCount(IntPtr menu);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int GetMenuString(IntPtr menu, uint index, StringBuilder text, int capacity, uint flags);
  [DllImport("user32.dll")]
  public static extern uint GetMenuState(IntPtr menu, uint index, uint flags);
  [DllImport("user32.dll")]
  public static extern uint GetMenuItemID(IntPtr menu, int index);
  [DllImport("user32.dll", SetLastError = true)]
  [return: MarshalAs(UnmanagedType.Bool)]
  public static extern bool PostMessage(IntPtr window, uint message, UIntPtr wParam, IntPtr lParam);
}
'@

$windowHandle = (Get-Process -Id $ApplicationPid).MainWindowHandle
if ($windowHandle -eq [IntPtr]::Zero) {
  throw "No native application window for PID $ApplicationPid."
}

$menuBar = [RequestsMenuWindow]::GetMenu($windowHandle)
if ($menuBar -eq [IntPtr]::Zero) {
  throw "The Carteiro window for PID $ApplicationPid has no native menu."
}

$requestsMenu = [IntPtr]::Zero
for ($index = 0; $index -lt [RequestsMenuWindow]::GetMenuItemCount($menuBar); $index++) {
  $name = [Text.StringBuilder]::new(256)
  [void][RequestsMenuWindow]::GetMenuString($menuBar, $index, $name, $name.Capacity, 0x0400)
  if ($name.ToString().Replace("&", "") -eq $MenuName) {
    $requestsMenu = [RequestsMenuWindow]::GetSubMenu($menuBar, $index)
    break
  }
}
if ($requestsMenu -eq [IntPtr]::Zero) {
  throw "The native Requests menu '$MenuName' was not found for PID $ApplicationPid."
}

$itemCount = [RequestsMenuWindow]::GetMenuItemCount($requestsMenu)
if ($itemCount -ne 13) {
  throw "The native Requests menu exposes $itemCount entries; expected 11 actions and 2 separators."
}

$state = [RequestsMenuWindow]::GetMenuState($requestsMenu, $ItemIndex, 0x0400)
if ($state -eq [uint32]::MaxValue -or ($state -band 0x0803) -ne 0) {
  throw "Native Requests menu item $ItemIndex is missing, disabled, or a separator."
}
$commandId = [RequestsMenuWindow]::GetMenuItemID($requestsMenu, $ItemIndex)
if ($commandId -eq [uint32]::MaxValue) {
  throw "Native Requests menu item $ItemIndex has no command ID."
}

# Frameless windows have an HMENU but no UIA MenuBar. Dispatch its real WM_COMMAND.
if (-not [RequestsMenuWindow]::PostMessage($windowHandle, 0x0111, [UIntPtr]::new($commandId), [IntPtr]::Zero)) {
  throw [ComponentModel.Win32Exception]::new([Runtime.InteropServices.Marshal]::GetLastWin32Error())
}
