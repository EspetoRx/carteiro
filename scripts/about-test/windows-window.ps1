param(
  [Parameter(Mandatory = $true)][int]$ApplicationPid,
  [Parameter(Mandatory = $true)][int]$X,
  [Parameter(Mandatory = $true)][int]$Y,
  [Parameter(Mandatory = $true)][int]$Width,
  [Parameter(Mandatory = $true)][int]$Height
)

$ErrorActionPreference = "Stop"
Add-Type @'
using System;
using System.Runtime.InteropServices;

public static class RegressionWindow {
  [DllImport("user32.dll", SetLastError = true)]
  public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);

  [DllImport("user32.dll", SetLastError = true)]
  [return: MarshalAs(UnmanagedType.Bool)]
  public static extern bool SetWindowPos(
    IntPtr window, IntPtr insertAfter, int x, int y, int width, int height, uint flags);
}
'@

$application = Get-Process -Id $ApplicationPid
$window = $application.MainWindowHandle
if ($window -eq [IntPtr]::Zero) {
  throw "No native application window for PID $ApplicationPid."
}

$previousDpiContext = [RegressionWindow]::SetThreadDpiAwarenessContext([IntPtr](-4))
if ($previousDpiContext -eq [IntPtr]::Zero) {
  throw [System.ComponentModel.Win32Exception]::new([Runtime.InteropServices.Marshal]::GetLastWin32Error())
}
try {
  # Preserve focus and Z-order; resize the Tauri parent, not Edge's child WebView.
  if (-not [RegressionWindow]::SetWindowPos($window, [IntPtr]::Zero, $X, $Y, $Width, $Height, 0x0014)) {
    throw [System.ComponentModel.Win32Exception]::new([Runtime.InteropServices.Marshal]::GetLastWin32Error())
  }
} finally {
  [void][RegressionWindow]::SetThreadDpiAwarenessContext($previousDpiContext)
}
