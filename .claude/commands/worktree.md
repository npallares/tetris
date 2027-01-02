---
description: Crea un git worktree aislado en .tree/<nombre> y ejecuta allí el requerimiento recibido
argument-hint: <requerimiento a implementar>
allowed-tools: Bash(git worktree:*), Bash(git branch:*), Bash(git status:*), Bash(git -C:*), Bash(ls:*), Bash(mkdir:*)
---

# /worktree

Requerimiento recibido:

<requerimiento>
$ARGUMENTS
</requerimiento>

Si el requerimiento está vacío, pide al usuario que lo indique y no hagas nada más.

## 1. Determinar el nombre

A partir del requerimiento, elige un nombre corto y descriptivo en `kebab-case` (minúsculas, sin tildes ni espacios, máximo ~4 palabras). Ejemplos:

- "Agregar un botón de pausa en el HUD" → `boton-pausa-hud`
- "Corregir el bug de la rotación en el borde" → `fix-rotacion-borde`

Comprueba con `git worktree list` y `git branch --list <nombre>` que no exista ya. Si existe, añade un sufijo numérico (`-2`, `-3`, …).

## 2. Crear el worktree

Desde la raíz del repositorio principal:

```bash
git worktree add .tree/<nombre> -b <nombre>
```

Esto crea la rama `<nombre>` a partir del `HEAD` actual y la deja aislada en `.tree/<nombre>`.

Asegúrate de que `.tree/` esté en el `.gitignore` del repositorio principal; si no está, añádelo.

## 3. Trabajar SOLO dentro del worktree

Todo el trabajo del requerimiento se hace dentro de `.tree/<nombre>`, sin tocar el código del directorio principal:

- Usa siempre rutas absolutas que empiecen por `<raíz del repo>/.tree/<nombre>/` al leer y editar archivos.
- Ejecuta los comandos con `git -C .tree/<nombre> ...` o con `cd` a esa carpeta.
- No modifiques, no hagas commit ni cambies de rama en el directorio principal (salvo el `.gitignore` del paso 2).
- Respeta las instrucciones de `CLAUDE.md` (todo en español).

## 4. Ejecutar el requerimiento

Implementa el requerimiento completo dentro del worktree. Al terminar:

1. Revisa los cambios con `git -C .tree/<nombre> status` y `git -C .tree/<nombre> diff`.
2. Haz commit en la rama `<nombre>` con un mensaje en español que describa el cambio.
3. No hagas merge ni push salvo que el usuario lo pida.

## 5. Informe final

Indica al usuario:

- Nombre del worktree y de la rama creados, y su ruta.
- Resumen de los cambios realizados y el commit.
- Cómo probarlo: `cd .tree/<nombre> && python3 -m http.server 8000`.
- Cómo integrarlo cuando quiera: `git merge <nombre>` desde `main`, y cómo eliminarlo: `git worktree remove .tree/<nombre> && git branch -d <nombre>`.
