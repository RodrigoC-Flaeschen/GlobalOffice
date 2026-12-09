' Roda o atualizar.ps1 no modo automatico sem abrir nenhuma janela.
' Usado pela tarefa agendada "GlobalOffice - Atualizar homologacao".
Set fso = CreateObject("Scripting.FileSystemObject")
pasta = fso.GetParentFolderName(WScript.ScriptFullName)
comando = "powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & pasta & "\atualizar.ps1"" -Automatico"
CreateObject("WScript.Shell").Run comando, 0, True
