param(
    [Parameter(Position=0)][ValidateSet('Iniciar','Detener','Estado')][string]$Accion = 'Estado',
    [switch]$NoAbrirNavegador
)
$ErrorActionPreference = 'Stop'
$raiz = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$privado = Join-Path $raiz 'datos-locales/ejecucion-local'

function Ruta-Proyecto([string]$relativa) {
    if ([IO.Path]::IsPathRooted($relativa)) { throw 'La configuración debe usar rutas relativas.' }
    $ruta = [IO.Path]::GetFullPath((Join-Path $raiz $relativa))
    if (-not $ruta.StartsWith($raiz + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Ruta fuera del proyecto: detenido.'
    }
    return $ruta
}
function Puerto-Abierto {
    $cliente = New-Object Net.Sockets.TcpClient
    try { $cliente.Connect($config.host, [int]$config.puerto); return $true }
    catch { return $false }
    finally { $cliente.Dispose() }
}
function Proceso-Propio {
    $escuchas = @(Get-NetTCPConnection -LocalAddress $config.host -LocalPort $config.puerto -State Listen -ErrorAction SilentlyContinue)
    if ($escuchas.Count -ne 1) { throw 'No se puede identificar un único servidor propio en ese puerto.' }
    $proceso = Get-CimInstance Win32_Process -Filter "ProcessId=$($escuchas[0].OwningProcess)"
    if (-not $proceso -or -not $proceso.CommandLine -or
        $proceso.CommandLine.Replace('/', '\').IndexOf($runtime.Replace('/', '\'), [StringComparison]::OrdinalIgnoreCase) -lt 0 -or
        $proceso.CommandLine -notmatch '\bservir\b' -or
        -not [regex]::IsMatch($proceso.CommandLine.Replace('/', '\'),
            '^\s*"?' + [regex]::Escape($python) + '"?\s', [Text.RegularExpressions.RegexOptions]::IgnoreCase)) {
        throw 'El puerto pertenece a otro proceso. No se iniciará otro servidor ni se detendrá ese proceso.'
    }
    return $proceso
}
try {
    $archivoConfig = Join-Path $privado 'config.json'
    if (-not (Test-Path -LiteralPath $archivoConfig)) {
        throw 'Falta datos-locales/ejecucion-local/config.json. Consulta docs/ejecucion-local.md.'
    }
    $config = Get-Content -LiteralPath $archivoConfig -Raw | ConvertFrom-Json
    if ($config.entorno -ne 'ficticio' -or $config.host -ne '127.0.0.8' -or [int]$config.puerto -ne 18008) {
        throw 'Este lanzador está reservado al entorno ficticio local configurado: 127.0.0.8:18008.'
    }
    $runtime = Ruta-Proyecto $config.runtime
    $dist = Ruta-Proyecto $config.dist
    $python = Ruta-Proyecto 'backend/.venv/Scripts/python.exe'
    $url = "http://$($config.host):$($config.puerto)/"
    if (-not (Test-Path -LiteralPath $runtime) -or -not (Test-Path -LiteralPath $python)) {
        throw 'Falta el entorno Python o su configuración privada. No se reinstalará ni se recreará la base automáticamente.'
    }
    if ($Accion -eq 'Detener') {
        if (-not (Puerto-Abierto)) { Write-Output 'Cartelera ya está apagada.'; exit 0 }
        $propio = Proceso-Propio
        Stop-Process -Id $propio.ProcessId
        Write-Output 'Cartelera apagada. PostgreSQL y los otros entornos permanecen activos.'
        exit 0
    }
    if ($Accion -eq 'Estado') {
        if (Puerto-Abierto) {
            $null = Proceso-Propio
            Write-Output "ENCENDIDA: $url (datos ficticios)"
        } else { Write-Output 'APAGADA. Usa Encender Cartelera.cmd.' }
        exit 0
    }
    Set-Location -LiteralPath $raiz
    Write-Output 'Comprobando el entorno ficticio y PostgreSQL...'
    & $python $runtime check
    if ($LASTEXITCODE -ne 0) { throw 'La comprobación falló. Revisa PostgreSQL y la configuración privada; no se modificó la base.' }
    if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue) -or
        -not (Test-Path -LiteralPath (Join-Path $raiz 'frontend/node_modules'))) {
        throw 'Faltan Node/npm o las dependencias frontend. Consulta docs/instalacion.md; no se instalarán automáticamente.'
    }
    Write-Output 'Preparando la interfaz actual...'
    $preferenciaAnterior = $ErrorActionPreference
    try {
        # Windows PowerShell 5 representa los avisos stderr de Vite como ErrorRecord.
        # La condición de éxito es el código de salida, nunca la ausencia de avisos.
        $ErrorActionPreference = 'Continue'
        & npm.cmd run build --prefix (Join-Path $raiz 'frontend') -- --outDir $dist *> (Join-Path $privado 'compilacion.log')
        $codigoBuild = $LASTEXITCODE
    } finally { $ErrorActionPreference = $preferenciaAnterior }
    if ($codigoBuild -ne 0) { throw 'No se pudo compilar. Consulta datos-locales/ejecucion-local/compilacion.log.' }
    if (Puerto-Abierto) {
        $null = Proceso-Propio
        Write-Output 'El servidor propio ya estaba encendido; no se duplicó.'
    } else {
        $proceso = Start-Process -FilePath $python -ArgumentList @('"' + $runtime + '"', 'servir') -WorkingDirectory $raiz -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $privado 'servidor.log') -RedirectStandardError (Join-Path $privado 'servidor-error.log')
        $limite = [DateTime]::UtcNow.AddSeconds(20)
        while (-not (Puerto-Abierto)) {
            $proceso.Refresh()
            if ($proceso.HasExited -or [DateTime]::UtcNow -gt $limite) {
                throw 'El servidor no inició. Consulta datos-locales/ejecucion-local/servidor-error.log.'
            }
            Start-Sleep -Milliseconds 250
        }
        $null = Proceso-Propio
    }
    $respuesta = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 10
    if ($respuesta.StatusCode -ne 200 -or $respuesta.Content -notmatch 'DATOS FICTICIOS') {
        throw 'La página no corresponde al entorno ficticio esperado.'
    }
    Write-Output "LISTA: $url (datos ficticios; no es producción ni aceptación .6)"
    if (-not $NoAbrirNavegador) { Start-Process $url }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
