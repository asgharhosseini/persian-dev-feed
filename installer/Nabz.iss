#define Payload GetEnv("NABZ_BUILD_PAYLOAD")
#define OutDir GetEnv("NABZ_BUILD_OUTPUT")
#define AppVersion GetEnv("NABZ_BUILD_VERSION")
#ifdef TestBuild
  #define AppId "{{EDD71B2B-A7E5-4A9D-99E3-6E2F59A23267}"
  #define AppName "Nabz Installer Test"
  #define OutputName "Nabz-Setup-QA"
  #define TaskPrefix "PersianDevFeed-QA"
  #define LocalPort "4281"
#else
  #define AppId "{{72B42D88-3210-4C8D-BC72-EDF1C2A64150}"
  #define AppName "Nabz - Persian Dev Feed"
  #define OutputName "Nabz-Setup-" + AppVersion + "-x64"
  #define TaskPrefix "PersianDevFeed"
  #define LocalPort "4178"
#endif

[Setup]
AppId={#AppId}
AppName={#AppName}
AppVersion={#AppVersion}
DefaultDirName={localappdata}\Programs\{#AppName}
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
OutputDir={#OutDir}
OutputBaseFilename={#OutputName}
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
CloseApplications=no
SetupLogging=yes
UninstallDisplayName={#AppName}

[Tasks]
Name: desktopicon; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts"

[Files]
Source: "{#Payload}\scripts\Manage-Desktop.ps1"; Flags: dontcopy
Source: "{#Payload}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\{#AppName}\Nabz"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "{code:OpenParameters}"; WorkingDir: "{app}"
Name: "{autodesktop}\{#AppName}"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "{code:OpenParameters}"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "{code:OpenParameters}"; Description: "Open the local news reader"; Flags: postinstall skipifsilent nowait runhidden

[UninstallRun]
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "{code:RemoveParameters}"; RunOnceId: "NabzRemoveTasks"; Flags: runhidden waituntilterminated

[Code]
function Arguments(const Script, Mode: String): String;
begin
  Result := '-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + Script + '" -Mode ' + Mode +
    ' -AppRoot "' + ExpandConstant('{app}') + '" -TaskPrefix {#TaskPrefix} -Port {#LocalPort}';
#ifdef TestBuild
  Result := Result + ' -SkipUpdater';
#endif
end;

function InstalledArguments(const Mode: String): String;
begin
  Result := Arguments(ExpandConstant('{app}\scripts\Manage-Desktop.ps1'), Mode);
end;

function OpenParameters(Param: String): String;
begin
  Result := InstalledArguments('Open');
end;

function RemoveParameters(Param: String): String;
begin
  Result := InstalledArguments('Remove');
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Code: Integer;
begin
  Result := '';
  ExtractTemporaryFile('Manage-Desktop.ps1');
  if not Exec(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'),
    Arguments(ExpandConstant('{tmp}\Manage-Desktop.ps1'), 'Prepare'), '', SW_HIDE, ewWaitUntilTerminated, Code) or (Code <> 0) then
    Result := 'Nabz could not stop a previous packaged instance. Close Nabz and retry.';
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Code: Integer;
begin
  if (CurStep = ssPostInstall) then begin
    if not Exec(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'), InstalledArguments('Install'),
      ExpandConstant('{app}'), SW_HIDE, ewWaitUntilTerminated, Code) or (Code <> 0) then
      RaiseException('Could not start the local news reader. See the Nabz setup and server logs in the installation folder.');
  end;
end;
