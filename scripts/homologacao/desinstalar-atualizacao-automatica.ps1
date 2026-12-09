<#
  Remove a tarefa agendada criada por instalar-atualizacao-automatica.ps1.
  O sistema continua funcionando; só para de se atualizar sozinho.
#>
$ErrorActionPreference = 'Stop'
$nomeTarefa = 'GlobalOffice - Atualizar homologacao'

if (Get-ScheduledTask -TaskName $nomeTarefa -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $nomeTarefa -Confirm:$false
    Write-Host 'Atualização automática removida.' -ForegroundColor Green
} else {
    Write-Host 'A atualização automática não estava instalada.'
}
Write-Host 'Para atualizar manualmente, use o atualizar.bat na pasta do projeto.'
