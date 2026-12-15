<#
  Atualiza a homologação local do Global Office: baixa a versão nova do GitHub
  (git pull) e reconstrói o ambiente (docker compose up -d --build).

  Modo manual (atalho atualizar.bat): sempre atualiza e mostra tudo na tela.
  Modo automático (-Automatico, usado pela tarefa agendada do Windows):
    - só faz algo quando há versão nova na main (ou quando a última versão baixada
      ainda não foi construída);
    - não mexe se houver alterações locais nos arquivos, se não estiver na main
      ou se o Docker Desktop estiver fechado;
    - grava tudo em %LOCALAPPDATA%\GlobalOffice\atualizacao.log.
#>
param(
    [switch]$Automatico
)

$ErrorActionPreference = 'Continue'
$env:GIT_TERMINAL_PROMPT = '0'   # nunca ficar parado esperando senha
$env:GCM_INTERACTIVE = 'never'

$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$pastaDados = Join-Path $env:LOCALAPPDATA 'GlobalOffice'
$log = Join-Path $pastaDados 'atualizacao.log'
$estado = Join-Path $pastaDados 'ultima-versao-construida.txt'
$branchPrincipal = 'main'

if (-not (Test-Path $pastaDados)) { New-Item -ItemType Directory -Path $pastaDados | Out-Null }

# Mantém o log pequeno: acima de 1 MB vira atualizacao.log.1
if ((Test-Path $log) -and ((Get-Item $log).Length -gt 1MB)) {
    Move-Item -Force $log "$log.1" -ErrorAction SilentlyContinue
}

function Escrever([string]$texto) {
    $linha = '{0}  {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $texto
    # O log pode estar ocupado pela outra atualização (atalho e tarefa ao mesmo tempo):
    # nesse caso a linha só não vai para o arquivo, sem mostrar erro.
    Add-Content -Path $log -Value $linha -Encoding UTF8 -ErrorAction SilentlyContinue
    if (-not $Automatico) { Write-Host $texto }
}

# Roda um comando externo. No modo automático a saída vai para o log;
# no manual aparece na tela. Devolve o código de saída.
function Rodar([string]$comando) {
    if ($Automatico) {
        Add-Content -Path $log -Value "> $comando" -Encoding UTF8
        cmd /c "$comando >> `"$log`" 2>&1"
    } else {
        Write-Host "> $comando" -ForegroundColor DarkGray
        cmd /c "$comando 2>&1" | Out-Host
    }
    return $LASTEXITCODE
}

# Antes de reconstruir, guarda uma cópia de todos os bancos (central e dos clientes) em
# %USERPROFILE%\GlobalOffice-backups\<data>-atualizacao\bancos.sql. Se o banco ainda não
# existe (primeira instalação), não há o que guardar. Devolve $false se o backup falhar.
function FazerBackup {
    $db = (cmd /c 'docker compose ps -q --status running db 2>nul' | Out-String).Trim()
    if (-not $db) {
        Escrever 'Banco ainda não está rodando: sem backup antes desta atualização.'
        return $true
    }
    $pasta = Join-Path $env:USERPROFILE ('GlobalOffice-backups\{0}-atualizacao' -f (Get-Date -Format 'yyyy-MM-dd_HHmm'))
    New-Item -ItemType Directory -Force -Path $pasta | Out-Null
    $arquivo = Join-Path $pasta 'bancos.sql'
    Escrever "Fazendo backup dos bancos em $arquivo ..."
    cmd /c "docker compose exec -T db pg_dumpall -U globaloffice_owner > `"$arquivo`" 2>nul"
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $arquivo) -or (Get-Item $arquivo).Length -eq 0) {
        Escrever 'ERRO: o backup dos bancos falhou. A atualização foi cancelada para não arriscar os dados.'
        return $false
    }
    return $true
}

# Só uma atualização por vez (o atalho e a tarefa podem coincidir)
$trava = New-Object System.Threading.Mutex($false, 'Local\GlobalOfficeAtualizacao')
$peguei = $false
try { $peguei = $trava.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $peguei = $true }
if (-not $peguei) {
    Escrever 'Outra atualização (a automática) já está em andamento. Espere alguns minutos e rode de novo.'
    exit 0
}

try {
    Set-Location $repo

    if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
        Escrever 'ERRO: o Git não foi encontrado. Instale em https://git-scm.com/downloads'
        exit 1
    }

    # ----------------------------------------------------------------- automático
    if ($Automatico) {
        cmd /c 'git fetch --quiet origin 2>nul'
        if ($LASTEXITCODE -ne 0) {
            # sem internet ou GitHub fora: tenta de novo na próxima rodada, sem encher o log
            exit 0
        }

        $branch = (git rev-parse --abbrev-ref HEAD).Trim()
        $local = (git rev-parse HEAD).Trim()
        $remoto = git rev-parse --verify --quiet "origin/$branchPrincipal"
        if (-not $remoto) {
            Escrever "Pulando: não encontrei a branch '$branchPrincipal' no GitHub (origin/$branchPrincipal)."
            exit 0
        }
        $remoto = "$remoto".Trim()
        $construida = ''
        if (Test-Path $estado) { $construida = (Get-Content $estado -Raw).Trim() }

        $temNovidade = ($local -ne $remoto)
        $faltaConstruir = ($construida -ne $local) -and ($construida -ne "falhou:$local")
        if (-not $temNovidade -and -not $faltaConstruir) { exit 0 }

        if ($branch -ne $branchPrincipal) {
            Escrever "Pulando: a pasta está na branch '$branch', não na '$branchPrincipal'."
            exit 0
        }

        $alteracoes = git status --porcelain --untracked-files=no
        if ($alteracoes) {
            Escrever 'Pulando: há arquivos alterados na pasta do projeto (git status). Atualize manualmente.'
            exit 0
        }

        cmd /c 'docker info >nul 2>&1'
        if ($LASTEXITCODE -ne 0) {
            Escrever 'Pulando: o Docker Desktop não está rodando.'
            exit 0
        }

        if ($temNovidade) {
            Escrever "Versão nova encontrada ($($remoto.Substring(0,7))). Atualizando..."
            if ((Rodar "git merge --ff-only --quiet origin/$branchPrincipal") -ne 0) {
                Escrever 'ERRO: não foi possível atualizar o código (git). Atualize manualmente com atualizar.bat.'
                exit 1
            }
        } else {
            Escrever 'A versão atual ainda não tinha sido construída. Construindo...'
        }

        $versao = (git rev-parse HEAD).Trim()
        if (-not (FazerBackup)) {
            Set-Content -Path $estado -Value "falhou:$versao" -Encoding ASCII
            exit 1
        }
        if ((Rodar 'docker compose up -d --build') -ne 0) {
            Set-Content -Path $estado -Value "falhou:$versao" -Encoding ASCII
            Escrever 'ERRO: o docker compose falhou. Veja as linhas acima. Não vou tentar de novo até sair outra versão.'
            exit 1
        }
        Set-Content -Path $estado -Value $versao -Encoding ASCII
        Escrever "OK: homologação atualizada para a versão $($versao.Substring(0,7))."
        exit 0
    }

    # --------------------------------------------------------------------- manual
    Write-Host ''
    Write-Host '=== Atualizando a homologação do Global Office ===' -ForegroundColor Cyan
    Write-Host "Pasta: $repo"
    Write-Host ''

    cmd /c 'docker info >nul 2>&1'
    if ($LASTEXITCODE -ne 0) {
        Escrever 'ERRO: o Docker Desktop não está rodando. Abra o Docker Desktop, espere ficar verde e tente de novo.'
        exit 1
    }

    Escrever 'Baixando a versão nova (git pull)...'
    if ((Rodar 'git pull --ff-only') -ne 0) {
        Escrever 'ERRO: o git pull falhou. Se houver arquivos alterados, veja com "git status".'
        exit 1
    }

    Escrever 'Reconstruindo o ambiente (docker compose up -d --build). Pode levar alguns minutos...'
    $versao = (git rev-parse HEAD).Trim()
    if (-not (FazerBackup)) { exit 1 }
    if ((Rodar 'docker compose up -d --build') -ne 0) {
        Set-Content -Path $estado -Value "falhou:$versao" -Encoding ASCII
        Escrever 'ERRO: o docker compose falhou. Veja as mensagens acima.'
        exit 1
    }
    Set-Content -Path $estado -Value $versao -Encoding ASCII

    Write-Host ''
    Escrever "OK: homologação atualizada para a versão $($versao.Substring(0,7))."
    Write-Host 'Abra http://localhost:8080' -ForegroundColor Green
    exit 0
}
finally {
    $trava.ReleaseMutex()
    $trava.Dispose()
}
