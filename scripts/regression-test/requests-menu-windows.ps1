param(
  [Parameter(Mandatory = $true)][ValidateRange(0, 10)][int]$ItemIndex
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
Add-Type @'
using System;
using System.Runtime.InteropServices;

public static class RequestsMenuWindow {
  [DllImport("user32.dll")]
  public static extern IntPtr GetForegroundWindow();
}
'@

$windowHandle = [RequestsMenuWindow]::GetForegroundWindow()
if ($windowHandle -eq [IntPtr]::Zero) {
  throw "No foreground application window is available for the native Requests menu."
}

$window = [System.Windows.Automation.AutomationElement]::FromHandle($windowHandle)
$menuBarCondition = [System.Windows.Automation.PropertyCondition]::new(
  [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
  [System.Windows.Automation.ControlType]::MenuBar
)
$menuItemCondition = [System.Windows.Automation.PropertyCondition]::new(
  [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
  [System.Windows.Automation.ControlType]::MenuItem
)
$menuCondition = [System.Windows.Automation.PropertyCondition]::new(
  [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
  [System.Windows.Automation.ControlType]::Menu
)
$menuBar = $window.FindFirst(
  [System.Windows.Automation.TreeScope]::Descendants,
  $menuBarCondition
)
if ($null -eq $menuBar) {
  throw "The foreground Carteiro window has no accessible native menu bar."
}

$requestsNames = @("Requests", "Requisições", "Solicitudes", "Requêtes", "リクエスト", "请求")
$topLevelItems = $menuBar.FindAll(
  [System.Windows.Automation.TreeScope]::Children,
  $menuItemCondition
)
$requestsMenu = $null
foreach ($item in $topLevelItems) {
  $name = $item.Current.Name -replace "&", ""
  if ($requestsNames -contains $name) {
    $requestsMenu = $item
    break
  }
}
if ($null -eq $requestsMenu) {
  throw "The native Requests menu was not found in the foreground Carteiro window."
}

try {
  $requestsMenu.GetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern).Expand()
} catch {
  $requestsMenu.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
}

Start-Sleep -Milliseconds 100
$root = [System.Windows.Automation.AutomationElement]::RootElement
$menus = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $menuCondition)
$popup = $null
foreach ($menu in $menus) {
  $items = $menu.FindAll([System.Windows.Automation.TreeScope]::Children, $menuItemCondition)
  if ($items.Count -ge 11) {
    $popup = $menu
    break
  }
}
if ($null -eq $popup) {
  throw "The native Requests menu did not expose its expected action items."
}

$actions = $popup.FindAll([System.Windows.Automation.TreeScope]::Children, $menuItemCondition)
if ($actions.Count -ne 11) {
  throw "The native Requests menu exposes $($actions.Count) actions; expected 11."
}
$actions.Item($ItemIndex).GetCurrentPattern(
  [System.Windows.Automation.InvokePattern]::Pattern
).Invoke()
