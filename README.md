<h1 align="center">VoxDial</h1>

<p align="center"><strong>Control de volumen por persona y por directo en BetterDiscord.</strong></p>

<p align="center">
  <a href="https://github.com/jvlpe/voxdial/releases/latest/download/VoxDial.plugin.js">Descargar VoxDial.plugin.js</a> ·
  <a href="#instalación">Instalación</a> ·
  <a href="#uso">Uso</a>
</p>

No encontraba ningún plugin de volumen para BetterDiscord que me funcionara bien, así que decidí hacer el mío. Desarrollé la primera versión en media hora con ayuda de IA. Quería poder subir a quien se oía flojo, bajar un directo y ajustar el volumen con la rueda o escribiendo el porcentaje desde el propio menú de Discord.

## Instalación

1. Descarga [VoxDial.plugin.js](https://github.com/jvlpe/voxdial/releases/latest/download/VoxDial.plugin.js).
2. En Discord, abre **Ajustes de usuario → BetterDiscord → Plugins → Abrir carpeta de plugins**.
3. Copia el archivo en esa carpeta y activa **VoxDial**.
4. Si tienes **BetterVolume** o la versión local anterior, **QuickVolume**, desactívala para evitar conflictos entre controles de volumen.

## Uso

| Acción | Cómo hacerlo |
| --- | --- |
| Ajustar una voz o un directo | Haz clic derecho en el usuario o en la transmisión y busca el control de volumen. |
| Cambiar el volumen con la rueda | Pasa el puntero por el control y gira la rueda para cambiar 5 puntos. Mantén **Mayús** para cambiar 25. |
| Introducir un valor exacto | Escribe el porcentaje en el campo numérico. |
| Ajustar rápido o volver al nivel normal | Usa **−50**, **−10**, **+10**, **+50** o **100 %**. |
| Cambiar el límite | Abre los ajustes del plugin y cambia el máximo. Vuelve a abrir el menú de volumen para aplicar ese límite. |

Los aumentos que superan el límite nativo se guardan en la configuración local de BetterDiscord. Si Discord cambia sus módulos internos de audio, el plugin puede necesitar una actualización.

## Licencia

[MIT](LICENSE)
