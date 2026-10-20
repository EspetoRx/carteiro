param(
  [int]$ApplicationPid,
  [string]$Operation,
  [string]$NamesJson,
  [string]$MenusJson,
  [string]$EntriesJson,
  [string]$WorkspaceName,
  [string]$Kind,
  [string]$Path
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$root = [System.Windows.Automation.AutomationElement]::RootElement
$scope = [System.Windows.Automation.TreeScope]::Descendants
$pidCondition = [System.Windows.Automation.PropertyCondition]::new(
  [System.Windows.Automation.AutomationElement]::ProcessIdProperty, $ApplicationPid)
$menuCondition = [System.Windows.Automation.AndCondition]::new($pidCondition,
  [System.Windows.Automation.PropertyCondition]::new(
    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
    [System.Windows.Automation.ControlType]::MenuItem))

function Find-Names($names) {
  $deadline = [DateTime]::UtcNow.AddSeconds(5)
  do {
    foreach ($element in $root.FindAll($scope, $menuCondition)) {
      if ($names -contains $element.Current.Name) { return $element }
    }
    Start-Sleep -Milliseconds 100
  } while ([DateTime]::UtcNow -lt $deadline)
  throw "Native test control not found for PID ${ApplicationPid}: $($names -join ', ')"
}
function Activate($element) {
  if (-not $element.Current.IsEnabled) { throw "Native test control disabled: $($element.Current.Name)" }
  $pattern = $null
  if ($element.TryGetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern, [ref]$pattern) -and
      $pattern.Current.ExpandCollapseState -ne [System.Windows.Automation.ExpandCollapseState]::LeafNode) {
    $pattern.Expand()
  } elseif ($element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$pattern)) {
    $pattern.Invoke()
  } else { throw "Native control has no supported activation pattern: $($element.Current.Name)" }
}
if ($Operation -eq "open-menu") {
  Activate (Find-Names (ConvertFrom-Json $MenusJson))
} elseif ($Operation -eq "menu-visible") {
  $item = Find-Names (ConvertFrom-Json $MenusJson)
  $pattern = $item.GetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern)
  if ($pattern.Current.ExpandCollapseState -eq [System.Windows.Automation.ExpandCollapseState]::Expanded) { "true" } else { "false" }
} elseif ($Operation -eq "dismiss-menu") {
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.SendKeys]::SendWait("{ESC}")
} elseif ($Operation -eq "menu" -or $Operation -eq "check-menu") {
  Activate (Find-Names (ConvertFrom-Json $MenusJson))
  if ($Operation -eq "menu") {
    Activate (Find-Names (ConvertFrom-Json $NamesJson))
    if ($WorkspaceName) { Activate (Find-Names @($WorkspaceName)) }
  } else {
    foreach ($entry in (ConvertFrom-Json $EntriesJson)) {
      $item = Find-Names $entry.names
      if ($item.Current.IsEnabled -ne $entry.enabled) { throw "Wrong native menu availability: $($item.Current.Name)" }
    }
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.SendKeys]::SendWait("{ESC}")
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
  if (-not $Path) {
    Activate (Find-Id "2")
  } else {
    $field = Find-Id "1001"
    if (-not $field -and $Kind -eq "directory") { $field = Find-Id "1152" }
    if (-not $field) { throw "Native file-name input not found" }
    $field.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue($Path)
    Activate (Find-Id "1")
  }
  $handle = $dialog.Current.NativeWindowHandle
  $deadline = [DateTime]::UtcNow.AddSeconds(10)
  do {
    $open = $false
    foreach ($item in $root.FindAll($scope, $pidCondition)) {
      if ($item.Current.NativeWindowHandle -eq $handle) { $open = $true; break }
    }
    if ($open) { Start-Sleep -Milliseconds 100 }
  } while ($open -and [DateTime]::UtcNow -lt $deadline)
  if ($open) { throw "Native $Kind dialog did not close after confirmation/cancellation" }
} else { throw "Unknown native workspace test operation: $Operation" }
