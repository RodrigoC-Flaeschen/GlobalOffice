<#
  Cria a tarefa agendada do Windows que mantém a homologação local atualizada.
  A cada poucos minutos ela verifica se saiu versão nova na main do GitHub e,
  se saiu, roda git pull + docker compose up -d --build sozinha, sem abrir janela.

  Rodar uma vez (dois cliques em instalar-atualizacao-automatica.bat).
  Não precisa ser administrador. Para remover: desinstalar-atualizacao-automatica.bat
#>
param(
    [int]$Minutos = 5,
    [switch]$NaoIniciarAgora
)

$ErrorActionPreference = 'Stop'
$nomeTarefa = 'GlobalOffice - Atualizar homologacao'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$vbs = Join-Path $PSScriptRoot 'executar-oculto.vbs'
$log = Join-Path $env:LOCALAPPDATA 'GlobalOffice\atualizacao.log'

if (-not (Test-Path $vbs)) { throw "Arquivo não encontrado: $vbs" }
if ($Minutos -lt 1) { $Minutos = 1 }

$usuario = [Security.Principal.WindowsIdentity]::GetCurrent().Name

$acao = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$vbs`"" -WorkingDirectory $repo
$gatilho = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes $Minutos)
$config = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
    -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 1)
$quem = New-ScheduledTaskPrincipal -UserId $usuario -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $nomeTarefa -Action $acao -Trigger $gatilho -Settings $config -Principal $quem `
    -Description "Verifica a cada $Minutos minutos se há versão nova do Global Office na main e atualiza a homologação local ($repo). Log: $log" `
    -Force | Out-Null

Write-Host ''
Write-Host 'Atualização automática instalada.' -ForegroundColor Green
Write-Host "  Tarefa do Windows: $nomeTarefa"
Write-Host "  Pasta do projeto:  $repo"
Write-Host "  Verifica a cada:   $Minutos minutos (só quando você está logado no Windows)"
Write-Host "  Histórico (log):   $log"
Write-Host ''
Write-Host 'Ela não faz nada se o Docker Desktop estiver fechado ou se houver arquivos alterados na pasta.'

if (-not $NaoIniciarAgora) {
    Start-ScheduledTask -TaskName $nomeTarefa
    Write-Host 'Primeira verificação iniciada agora, em segundo plano.'
}
