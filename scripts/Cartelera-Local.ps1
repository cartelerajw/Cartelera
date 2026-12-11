param(
    [Parameter(Position=0)][ValidateSet('Iniciar','Detener','Estado')][string]$Accion = 'Estado',
    [switch]$NoAbrirNavegador,
    [switch]$Operativa
)
$ErrorActionPreference = 'Stop'
$raiz = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$carpeta = if ($Operativa) { 'datos-locales/ejecucion-operativa' } else { 'datos-locales/ejecucion-local' }
$privado = Join-Path $raiz $carpeta
$tipo = if ($Operativa) { 'operativo-local' } else { 'ficticio' }
$hostEsperado = if ($Operativa) { '127.0.0.9' } else { '127.0.0.8' }
$puertoEsperado = if ($Operativa) { 18009 } else { 18008 }
$marca = if ($Operativa) { 'DATOS REALES' } else { 'DATOS FICTICIOS' }
$descripcion = if ($Operativa) { 'datos reales, revision local' } else { 'datos ficticios' }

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
        throw "Falta $carpeta/config.json. Consulta docs/ejecucion-local.md."
    }
    $config = Get-Content -LiteralPath $archivoConfig -Raw | ConvertFrom-Json
    if ($config.entorno -ne $tipo -or $config.host -ne $hostEsperado -or [int]$config.puerto -ne $puertoEsperado) {
        throw 'La configuracion no corresponde al entorno local elegido.'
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
            Write-Output "ENCENDIDA: $url ($descripcion)"
        } else { Write-Output 'APAGADA. Usa el acceso Encender del entorno elegido.' }
        exit 0
    }
    Set-Location -LiteralPath $raiz
    Write-Output "Comprobando $descripcion y PostgreSQL..."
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
    if ($codigoBuild -ne 0) { throw "No se pudo compilar. Consulta $carpeta/compilacion.log." }
    if ($Operativa) {
        & $python $runtime estaticos
        if ($LASTEXITCODE -ne 0) { throw 'No se pudieron preparar los archivos estaticos.' }
    }
    if (Puerto-Abierto) {
        $null = Proceso-Propio
        Write-Output 'El servidor propio ya estaba encendido; no se duplicó.'
    } else {
        $proceso = Start-Process -FilePath $python -ArgumentList @('"' + $runtime + '"', 'servir') -WorkingDirectory $raiz -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $privado 'servidor.log') -RedirectStandardError (Join-Path $privado 'servidor-error.log')
        $limite = [DateTime]::UtcNow.AddSeconds(20)
        while (-not (Puerto-Abierto)) {
            $proceso.Refresh()
            if ($proceso.HasExited -or [DateTime]::UtcNow -gt $limite) {
                throw "El servidor no inicio. Consulta $carpeta/servidor-error.log."
            }
            Start-Sleep -Milliseconds 250
        }
        $null = Proceso-Propio
    }
    $respuesta = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 10
    if ($respuesta.StatusCode -ne 200 -or $respuesta.Content -notmatch $marca) {
        throw 'La pagina no corresponde al entorno local esperado.'
    }
    Write-Output "LISTA: $url ($descripcion; no es produccion ni aceptacion .6)"
    if (-not $NoAbrirNavegador) { Start-Process $url }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
