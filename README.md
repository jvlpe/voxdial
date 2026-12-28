<h1 align="center">VoxDial</h1>
<p align="center"><strong>Volumen por persona y por directo en BetterDiscord.</strong></p>
<p align="center">
  <a href="https://github.com/jvlpe/voxdial/releases/latest/download/VoxDial.plugin.js"><strong>Descargar VoxDial.plugin.js</strong></a>
  · <a href="#instalación">Instalación</a>
  · <a href="#controles">Controles</a>
</p>

---

<p align="center">
  <img src="docs/controles.png" width="300" alt="VoxDial en el menú real de Discord. Se ven el deslizador de volumen de usuario, el campo de porcentaje y los botones de ajuste rápido.">
</p>

No encontraba ningún plugin de volumen para BetterDiscord que me funcionara bien, así que decidí hacer el mío. Desarrollé la primera versión en media hora con ayuda de IA. Quería subir a quien se oía flojo, bajar un directo y ajustar el volumen con la rueda o escribiendo el porcentaje desde el propio menú de Discord.

## Instalación

1. Descarga [VoxDial.plugin.js](https://github.com/jvlpe/voxdial/releases/latest/download/VoxDial.plugin.js).
2. Abre **Ajustes de usuario → BetterDiscord → Plugins → Abrir carpeta de plugins**.
3. Copia el archivo en la carpeta y activa **VoxDial**.
4. Si tienes **BetterVolume** o **QuickVolume**, desactívalo para evitar controles duplicados.

## Controles

Haz clic derecho en un usuario o en una transmisión y busca el control de volumen.

| Control | Qué hace |
| --- | --- |
| Deslizador o campo numérico | Ajusta el volumen o escribe el porcentaje exacto. |
| Rueda | Sube o baja el volumen en pasos de 5 puntos. |
| <kbd>Mayús</kbd> + rueda | Cambia el volumen en pasos de 25 puntos. |
| **−50**, **−10**, **+10**, **+50** | Ajusta el porcentaje con un clic. |
| **100 %** | Vuelve al volumen normal. |

## Límite de volumen

En los ajustes de VoxDial puedes cambiar el máximo del deslizador. Abre de nuevo el menú de volumen para aplicar el nuevo límite. Los aumentos que superan el límite nativo se guardan en la configuración local de BetterDiscord.

<p align="center">
  <img src="docs/ajustes.png" width="694" alt="Panel real de ajustes de VoxDial en BetterDiscord con el campo para cambiar el máximo de volumen.">
</p>

Si una actualización de Discord cambia sus módulos internos de audio, VoxDial puede necesitar una actualización.

## Licencia

[MIT](LICENSE)
