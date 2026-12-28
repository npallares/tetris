Estas son las 7 piezas como matrices cuadradas. Cada celda vale `0` si está vacía o el número del tipo de pieza (1 a 7), igual que en `game.js`, donde ese número también es el índice del color:

```json
{
  "I": [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ],
  "J": [
    [2, 0, 0],
    [2, 2, 2],
    [0, 0, 0]
  ],
  "L": [
    [0, 0, 3],
    [3, 3, 3],
    [0, 0, 0]
  ],
  "O": [
    [4, 4],
    [4, 4]
  ],
  "S": [
    [0, 5, 5],
    [5, 5, 0],
    [0, 0, 0]
  ],
  "T": [
    [0, 6, 0],
    [6, 6, 6],
    [0, 0, 0]
  ],
  "Z": [
    [7, 7, 0],
    [0, 7, 7],
    [0, 0, 0]
  ]
}
```

- **JSON y JavaScript:** el texto de arriba es JSON válido y también un objeto literal de JavaScript, así que puedes asignarlo directamente: `const SHAPES = { ... };`.
- **Por qué son cuadradas:** así `rotateCW` (transponer + invertir) gira cada pieza sobre su centro.
- **Antes de usarlo en el juego:** no he comprobado qué número tiene cada pieza en `PIECES` y `COLORS` de `game.js`. Si cambias las piezas por estas, los números tienen que coincidir con esos colores.