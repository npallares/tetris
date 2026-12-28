---
name: clima
description: Consulta el clima actual y el pronóstico de los próximos días para una ciudad o coordenadas, usando la API gratuita de Open-Meteo (sin API key). Úsala cuando el usuario pregunte por el clima, el tiempo, la temperatura, si va a llover, el viento o el pronóstico de algún lugar, o invoque /clima.
argument-hint: "[ciudad] [--dias N]"
allowed-tools: Bash(python3 .claude/skills/clima/scripts/clima.py:*)
---

# Clima

Obtiene el clima actual y el pronóstico ejecutando un script local en Python (solo biblioteca estándar) que consulta Open-Meteo.

## Cómo usarla

1. Determiná la ubicación:
   - Si el usuario pasó una ciudad (en `$ARGUMENTS` o en su mensaje), usala.
   - Si dio coordenadas, usá `--lat` y `--lon`.
   - Si no indicó ningún lugar, usá la ubicación por defecto: **Buenos Aires, Argentina** (alcanza con ejecutar el script sin ciudad).
2. Determiná los días de pronóstico: por defecto 3; si pide "la semana" usá `--dias 7` (máximo 16).
3. Ejecutá desde la raíz del proyecto:

   ```bash
   python3 .claude/skills/clima/scripts/clima.py "Ciudad" --dias 3
   python3 .claude/skills/clima/scripts/clima.py --lat -34.6 --lon -58.38
   python3 .claude/skills/clima/scripts/clima.py --dias 3   # Buenos Aires, Argentina
   ```

   Si el nombre es ambiguo (p. ej. "Córdoba"), agregá provincia o país: `"Córdoba, Argentina"`. Si el script no encuentra la ciudad, probá solo con el nombre principal o pedí al usuario más detalle.

4. Respondé en español con un resumen breve: estado actual, temperatura y sensación térmica, y lo relevante del pronóstico (lluvia, extremos de temperatura, viento fuerte). Si el usuario preguntó algo concreto ("¿llevo paraguas mañana?"), respondé eso primero.

## Notas

- Requiere conexión a internet (consulta `api.open-meteo.com` y `geocoding-api.open-meteo.com`).
- Las horas se devuelven en la zona horaria local del lugar consultado.
- Unidades: °C, km/h, mm.
