#!/usr/bin/env python3
"""Consulta el clima actual y el pronóstico de los próximos días con Open-Meteo.

Uso:
    python3 clima.py "Ciudad"            # clima actual + 3 días
    python3 clima.py "Ciudad" --dias 7   # pronóstico de 1 a 16 días
    python3 clima.py --lat -34.6 --lon -58.4
    python3 clima.py                     # sin ubicación: Buenos Aires, Argentina

Solo usa la biblioteca estándar. Open-Meteo no requiere API key.
"""
import argparse
import json
import sys
import urllib.parse
import urllib.request

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"

# Códigos WMO de Open-Meteo → descripción en español
CODIGOS_WMO = {
    0: "Despejado", 1: "Mayormente despejado", 2: "Parcialmente nublado", 3: "Nublado",
    45: "Niebla", 48: "Niebla con escarcha",
    51: "Llovizna leve", 53: "Llovizna moderada", 55: "Llovizna intensa",
    56: "Llovizna helada leve", 57: "Llovizna helada intensa",
    61: "Lluvia leve", 63: "Lluvia moderada", 65: "Lluvia intensa",
    66: "Lluvia helada leve", 67: "Lluvia helada intensa",
    71: "Nevada leve", 73: "Nevada moderada", 75: "Nevada intensa", 77: "Granos de nieve",
    80: "Chaparrones leves", 81: "Chaparrones moderados", 82: "Chaparrones violentos",
    85: "Chaparrones de nieve leves", 86: "Chaparrones de nieve intensos",
    95: "Tormenta", 96: "Tormenta con granizo leve", 99: "Tormenta con granizo intenso",
}


def obtener_json(url, params):
    consulta = urllib.parse.urlencode(params)
    peticion = urllib.request.Request(f"{url}?{consulta}", headers={"User-Agent": "clima-skill/1.0"})
    with urllib.request.urlopen(peticion, timeout=15) as resp:
        return json.load(resp)


def geocodificar(ciudad):
    datos = obtener_json(GEOCODING_URL, {"name": ciudad, "count": 1, "language": "es", "format": "json"})
    resultados = datos.get("results") or []
    if not resultados:
        sys.exit(f"Error: no se encontró la ciudad «{ciudad}».")
    r = resultados[0]
    partes = [r.get("name"), r.get("admin1"), r.get("country")]
    nombre = ", ".join(p for p in partes if p)
    return r["latitude"], r["longitude"], nombre


def describir(codigo):
    return CODIGOS_WMO.get(codigo, f"Código {codigo}")


CIUDAD_POR_DEFECTO = "Buenos Aires, Argentina"


def main():
    ap = argparse.ArgumentParser(description="Clima actual y pronóstico (Open-Meteo).")
    ap.add_argument("ciudad", nargs="?", default=CIUDAD_POR_DEFECTO,
                    help=f"Nombre de la ciudad (por defecto: {CIUDAD_POR_DEFECTO})")
    ap.add_argument("--lat", type=float)
    ap.add_argument("--lon", type=float)
    ap.add_argument("--dias", type=int, default=3, help="Días de pronóstico (1-16, por defecto 3)")
    args = ap.parse_args()

    if args.lat is not None and args.lon is not None:
        lat, lon, nombre = args.lat, args.lon, f"{args.lat}, {args.lon}"
    elif args.ciudad:
        lat, lon, nombre = geocodificar(args.ciudad)
    else:
        sys.exit("Error: indicá una ciudad o --lat y --lon.")

    dias = max(1, min(16, args.dias))
    datos = obtener_json(FORECAST_URL, {
        "latitude": lat,
        "longitude": lon,
        "current": "temperature_2m,apparent_temperature,relative_humidity_2m,"
                   "precipitation,weather_code,wind_speed_10m,wind_direction_10m",
        "daily": "weather_code,temperature_2m_max,temperature_2m_min,"
                 "precipitation_sum,precipitation_probability_max,wind_speed_10m_max",
        "timezone": "auto",
        "forecast_days": dias,
    })

    act = datos["current"]
    print(f"📍 {nombre}  (zona horaria: {datos.get('timezone')})")
    print(f"🕒 Actualizado: {act['time']}")
    print()
    print("Ahora:")
    print(f"  {describir(act['weather_code'])}")
    print(f"  Temperatura: {act['temperature_2m']} °C (sensación {act['apparent_temperature']} °C)")
    print(f"  Humedad: {act['relative_humidity_2m']} %")
    print(f"  Viento: {act['wind_speed_10m']} km/h desde {act['wind_direction_10m']}°")
    print(f"  Precipitación: {act['precipitation']} mm")
    print()
    print(f"Pronóstico ({dias} día{'s' if dias != 1 else ''}):")
    d = datos["daily"]
    for i, fecha in enumerate(d["time"]):
        prob = d["precipitation_probability_max"][i]
        prob_txt = f"{prob} %" if prob is not None else "s/d"
        print(f"  {fecha}: {describir(d['weather_code'][i])}, "
              f"{d['temperature_2m_min'][i]}–{d['temperature_2m_max'][i]} °C, "
              f"lluvia {d['precipitation_sum'][i]} mm (prob. {prob_txt}), "
              f"viento máx {d['wind_speed_10m_max'][i]} km/h")


if __name__ == "__main__":
    try:
        main()
    except urllib.error.URLError as e:
        sys.exit(f"Error de red al consultar Open-Meteo: {e}")
