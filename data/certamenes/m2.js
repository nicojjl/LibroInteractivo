export default {
  "moduleId": "m2",
  "titulo": "Certamen 2 · Listas",
  "duracion": 90,
  "preparacion": [
    {
      "titulo": "Repaso rápido de verificación",
      "enunciado": "Repasa índices, cortes y cambios en una lista.",
      "preguntas": [
        {
          "pregunta": "¿Cuál es el primer índice válido?",
          "respuesta": "0."
        }
      ]
    },
    {
      "titulo": "Ejercicio breve",
      "enunciado": "Predice el resultado antes de comprobarlo.",
      "preguntas": [
        {
          "pregunta": "¿Qué produce ['luz', 'red', 'voz'][:2]?",
          "respuesta": "['luz', 'red']."
        }
      ]
    },
    {
      "titulo": "Repaso frecuente",
      "enunciado": "Recupera la diferencia entre ordenar una lista y crear otra.",
      "preguntas": [
        {
          "pregunta": "¿Qué se conserva al usar sorted(lista)?",
          "respuesta": "La lista original y su orden."
        }
      ]
    },
    {
      "titulo": "Cuestionario de práctica",
      "enunciado": "Justifica cada respuesta.",
      "preguntas": [
        {
          "pregunta": "Verdadero o falso: una lista vacía admite el índice -1.",
          "respuesta": "Falso. Carece de elementos."
        },
        {
          "pregunta": "Verdadero o falso: un corte [:4] es válido con dos elementos.",
          "respuesta": "Verdadero. Devuelve los elementos disponibles."
        },
        {
          "pregunta": "¿Qué devuelve pop(0)?",
          "respuesta": "El elemento que retira del primer lugar."
        }
      ]
    },
    {
      "titulo": "Ejercicio práctico para el certamen",
      "enunciado": "Ordena los nombres de «luz mar ana», separados por espacios, e imprime solo los dos primeros separados por un espacio.",
      "practica": {
        "codigoInicial": "# Escribe tu código.\n",
        "variables": [
          "nombres"
        ],
        "entradaEjemplo": [
          "luz mar ana"
        ],
        "salidaEjemplo": "ana luz"
      }
    }
  ],
  "problemas": [
    {
      "titulo": "Programación de una feria vecinal",
      "enunciado_html_seguro": "<p>La organización publica un tablero al abrir la feria. La fila interna debe seguir reflejando el orden de llegada, aunque el tablero muestre una parte ordenada alfabéticamente.</p><h3>Contrato</h3><ol><li>Los puestos contienen identificadores en minúsculas separados por espacios. La lista original tiene al menos un puesto. Hay al menos una aparición de baja. Si se repite, retira solo la primera aparición.</li><li>Inserta nuevo en el índice posicion, contado desde cero sobre la lista después del retiro. El índice puede ser igual al largo de esa lista, lo que significa insertar al final.</li><li>Separa los primeros prioridad puestos del resto. Si prioridad supera el tamaño de la lista, todos tienen prioridad. Conserva el orden de esa parte y ordena alfabéticamente únicamente el resto para el tablero.</li><li>Imprime tres líneas con los prefijos exactos PRIORIDAD:, PUBLICO: y REGISTRO:. Usa un solo espacio entre nombres. REGISTRO conserva la lista editada tal como quedó antes de ordenarla. Si un grupo queda vacío, imprime solo su prefijo.</li></ol><p>Las variables llegan como texto. Resuelve con listas y operaciones de texto de este módulo. Comprueba tu programa con posiciones extremas y datos repetidos antes de entregar.</p><p><strong>Entrada</strong></p><pre>puestos = \"pan fruta libros agua\"\nbaja = \"fruta\"\nnuevo = \"tela\"\nposicion = \"1\"\nprioridad = \"2\"</pre><p><strong>Salida</strong></p><pre>PRIORIDAD: pan tela\nPUBLICO: agua libros\nREGISTRO: pan tela libros agua</pre>",
      "variables": [
        "puestos",
        "baja",
        "nuevo",
        "posicion",
        "prioridad"
      ],
      "entradaEjemplo": [
        "pan fruta libros agua",
        "fruta",
        "tela",
        "1",
        "2"
      ],
      "codigoInicial": "# Escribe tu código aquí.\n",
      "solucionReferencia": "fila = puestos.split()\nfila.remove(baja)\nfila.insert(int(posicion), nuevo)\nlimite = int(prioridad)\n# Solo la parte pública requiere ordenar. La lista editada se conserva.\nfrente = fila[:limite]\npublico = sorted(fila[limite:])\nprint(('PRIORIDAD: ' + ' '.join(frente)).rstrip())\nprint(('PUBLICO: ' + ' '.join(publico)).rstrip())\nprint('REGISTRO:', ' '.join(fila))",
      "testsOcultos": [
        {
          "tipo": "normal",
          "inputs": [
            "pan fruta libros agua",
            "fruta",
            "tela",
            "1",
            "2"
          ],
          "expectedOutput": "PRIORIDAD: pan tela\nPUBLICO: agua libros\nREGISTRO: pan tela libros agua"
        },
        {
          "tipo": "normal",
          "inputs": [
            "sur norte este oeste",
            "sur",
            "centro",
            "2",
            "1"
          ],
          "expectedOutput": "PRIORIDAD: norte\nPUBLICO: centro este oeste\nREGISTRO: norte este centro oeste"
        },
        {
          "tipo": "normal",
          "inputs": [
            "c b a z",
            "b",
            "d",
            "1",
            "2"
          ],
          "expectedOutput": "PRIORIDAD: c d\nPUBLICO: a z\nREGISTRO: c d a z"
        },
        {
          "tipo": "normal",
          "inputs": [
            "sol pan mar",
            "sol",
            "luz",
            "1",
            "1"
          ],
          "expectedOutput": "PRIORIDAD: pan\nPUBLICO: luz mar\nREGISTRO: pan luz mar"
        },
        {
          "tipo": "borde",
          "inputs": [
            "a a b",
            "a",
            "c",
            "2",
            "0"
          ],
          "expectedOutput": "PRIORIDAD:\nPUBLICO: a b c\nREGISTRO: a b c"
        },
        {
          "tipo": "borde",
          "inputs": [
            "b a b a",
            "b",
            "d",
            "0",
            "9"
          ],
          "expectedOutput": "PRIORIDAD: d a b a\nPUBLICO:\nREGISTRO: d a b a"
        },
        {
          "tipo": "borde",
          "inputs": [
            "z",
            "z",
            "q",
            "0",
            "1"
          ],
          "expectedOutput": "PRIORIDAD: q\nPUBLICO:\nREGISTRO: q"
        }
      ]
    },
    {
      "titulo": "Reprogramar dos funciones de cine",
      "enunciado_html_seguro": "<p>Dos salas reservan proyecciones de una misma cola. Ambas apuntan a posiciones de la cola original, pero los organizadores quieren mover algunos títulos restantes al final y conservar un registro de las dos reservas.</p><h3>Contrato</h3><ol><li>La cola tiene al menos dos títulos de una palabra y puede contener duplicados. Los índices a y b son enteros distintos y válidos, contados desde cero en la cola original. Guarda ambos títulos antes de quitar las dos posiciones. El orden de las reservas es A, luego B.</li><li>Sea restantes la lista después de retirar ambos títulos. El corte es un entero entre cero y el número de títulos restantes. Mueve los primeros corte títulos restantes al final, sin alterar el orden dentro de ninguna de las dos partes.</li><li>Forma la programación final con el estreno, la lista rotada y, al final, las dos reservas en orden A, B. No ordenes los títulos ni elimines duplicados.</li><li>Imprime cuatro líneas. La primera dice RESERVAS: y los dos títulos. La segunda dice ANTES: y la cola original. La tercera dice FUNCION: y la programación final. La cuarta dice VISTA: y los dos últimos títulos de la lista rotada en orden inverso, o todos si quedan menos de dos. Si la vista se queda sin títulos, imprime solo VISTA:.</li></ol><p>Las variables llegan como texto. Resuelve con listas y operaciones de texto de este módulo. Comprueba tu programa con posiciones extremas y datos repetidos antes de entregar.</p><p><strong>Entrada</strong></p><pre>cola = \"mar isla valle cerro luna\"\nindice_a = \"3\"\nindice_b = \"1\"\ncorte = \"1\"\nestreno = \"sol\"</pre><p><strong>Salida</strong></p><pre>RESERVAS: cerro isla\nANTES: mar isla valle cerro luna\nFUNCION: sol valle luna mar cerro isla\nVISTA: mar luna</pre>",
      "variables": [
        "cola",
        "indice_a",
        "indice_b",
        "corte",
        "estreno"
      ],
      "entradaEjemplo": [
        "mar isla valle cerro luna",
        "3",
        "1",
        "1",
        "sol"
      ],
      "codigoInicial": "# Escribe tu código aquí.\n",
      "solucionReferencia": "original = cola.split()\na, b = int(indice_a), int(indice_b)\nreservas = [original[a], original[b]]\nrestantes = original[:]\n# Retirar primero el índice mayor preserva la posición menor.\nposiciones = sorted([a, b], reverse=True)\nrestantes.pop(posiciones[0])\nrestantes.pop(posiciones[1])\nk = int(corte)\nrotada = restantes[k:] + restantes[:k]\nfuncion = [estreno] + rotada + reservas\nprint('RESERVAS:', ' '.join(reservas))\nprint('ANTES:', ' '.join(original))\nprint('FUNCION:', ' '.join(funcion))\nvista = rotada[max(0, len(rotada) - 2):]\nvista.reverse()\nprint(('VISTA: ' + ' '.join(vista)).rstrip())",
      "testsOcultos": [
        {
          "tipo": "normal",
          "inputs": [
            "mar isla valle cerro luna",
            "3",
            "1",
            "1",
            "sol"
          ],
          "expectedOutput": "RESERVAS: cerro isla\nANTES: mar isla valle cerro luna\nFUNCION: sol valle luna mar cerro isla\nVISTA: mar luna"
        },
        {
          "tipo": "normal",
          "inputs": [
            "a b c d e",
            "0",
            "4",
            "2",
            "z"
          ],
          "expectedOutput": "RESERVAS: a e\nANTES: a b c d e\nFUNCION: z d b c a e\nVISTA: c b"
        },
        {
          "tipo": "normal",
          "inputs": [
            "a b c d e f",
            "4",
            "2",
            "2",
            "g"
          ],
          "expectedOutput": "RESERVAS: e c\nANTES: a b c d e f\nFUNCION: g d f a b e c\nVISTA: b a"
        },
        {
          "tipo": "normal",
          "inputs": [
            "uno dos tres cuatro",
            "1",
            "2",
            "1",
            "nuevo"
          ],
          "expectedOutput": "RESERVAS: dos tres\nANTES: uno dos tres cuatro\nFUNCION: nuevo cuatro uno dos tres\nVISTA: uno cuatro"
        },
        {
          "tipo": "borde",
          "inputs": [
            "a a",
            "1",
            "0",
            "0",
            "b"
          ],
          "expectedOutput": "RESERVAS: a a\nANTES: a a\nFUNCION: b a a\nVISTA:"
        },
        {
          "tipo": "borde",
          "inputs": [
            "rojo rojo azul",
            "0",
            "2",
            "1",
            "verde"
          ],
          "expectedOutput": "RESERVAS: rojo azul\nANTES: rojo rojo azul\nFUNCION: verde rojo rojo azul\nVISTA: rojo"
        },
        {
          "tipo": "borde",
          "inputs": [
            "a b c d",
            "3",
            "0",
            "2",
            "a"
          ],
          "expectedOutput": "RESERVAS: d a\nANTES: a b c d\nFUNCION: a b c d a\nVISTA: c b"
        }
      ]
    }
  ],
  "revision": 3,
  "revisiones": {
    "1": [
      {
        "titulo": "Pizarras de la feria",
        "enunciado_html_seguro": "<p>Una feria recibe en <code>puestos</code> los nombres de sus puestos, en letras minúsculas separados por espacios. Puede haber nombres repetidos y la entrada puede estar vacía. <code>nuevo</code> contiene un solo nombre.</p><ol><li>Reúne los nombres de puestos en una lista y agrega el nuevo nombre al final.</li><li>Ordena una copia de la lista antes de armar la vista previa.</li><li>Imprime los tres primeros nombres de esa copia separados por un espacio, o todos si hay menos de tres. En otra línea imprime la lista en el orden de llegada, con el mismo separador.</li></ol><p><strong>Entrada</strong></p><pre>puestos = \"pan fruta libros\"\nnuevo = \"agua\"</pre><p><strong>Salida</strong></p><pre>agua fruta libros\npan fruta libros agua</pre>",
        "variables": [
          "puestos",
          "nuevo"
        ],
        "entradaEjemplo": [
          "pan fruta libros",
          "agua"
        ],
        "codigoInicial": "# Escribe tu código aquí.\n",
        "solucionReferencia": "# Conserva la lista de llegada y ordena una copia.\nlista = puestos.split()\nlista.append(nuevo)\npizarra = sorted(lista)\nprint(' '.join(pizarra[:3]))\nprint(' '.join(lista))",
        "testsOcultos": [
          {
            "tipo": "normal",
            "inputs": [
              "pan fruta libros",
              "agua"
            ],
            "expectedOutput": "agua fruta libros\npan fruta libros agua"
          },
          {
            "tipo": "normal",
            "inputs": [
              "sur norte centro",
              "costa"
            ],
            "expectedOutput": "centro costa norte\nsur norte centro costa"
          },
          {
            "tipo": "normal",
            "inputs": [
              "tela papel hilo",
              "lana"
            ],
            "expectedOutput": "hilo lana papel\ntela papel hilo lana"
          },
          {
            "tipo": "borde",
            "inputs": [
              "",
              "agua"
            ],
            "expectedOutput": "agua\nagua"
          },
          {
            "tipo": "borde",
            "inputs": [
              "pan pan",
              "pan"
            ],
            "expectedOutput": "pan pan pan\npan pan pan"
          },
          {
            "tipo": "borde",
            "inputs": [
              "sol",
              "mar"
            ],
            "expectedOutput": "mar sol\nsol mar"
          }
        ]
      },
      {
        "titulo": "Reordenar una cola de proyección",
        "enunciado_html_seguro": "<p>Una sala recibe una cola de títulos en <code>cola</code>, separados por espacios. La cola contiene al menos un título. <code>posicion</code> es un índice válido escrito como texto y <code>estreno</code> es un título nuevo de una sola palabra.</p><ol><li>Retira el título del índice indicado y guarda el título retirado.</li><li>Inserta el estreno al inicio de la cola. A continuación, invierte solo los títulos que quedaron después del estreno.</li><li>Imprime el título retirado, luego los dos primeros títulos resultantes separados por un espacio y finalmente la cantidad de títulos restantes en la cola. Usa una línea para cada salida.</li></ol><p><strong>Entrada</strong></p><pre>cola = \"mar isla valle cerro\"\nposicion = \"1\"\nestreno = \"luna\"</pre><p><strong>Salida</strong></p><pre>isla\nluna cerro\n4</pre>",
        "variables": [
          "cola",
          "posicion",
          "estreno"
        ],
        "entradaEjemplo": [
          "mar isla valle cerro",
          "1",
          "luna"
        ],
        "codigoInicial": "# Escribe tu código aquí.\n",
        "solucionReferencia": "# pop retira por posición sin perder el título retirado.\nlista = cola.split()\nretirado = lista.pop(int(posicion))\nlista.reverse()\nlista.insert(0, estreno)\nprint(retirado)\nprint(' '.join(lista[:2]))\nprint(len(lista))",
        "testsOcultos": [
          {
            "tipo": "normal",
            "inputs": [
              "mar isla valle cerro",
              "1",
              "luna"
            ],
            "expectedOutput": "isla\nluna cerro\n4"
          },
          {
            "tipo": "normal",
            "inputs": [
              "a b c d e",
              "2",
              "z"
            ],
            "expectedOutput": "c\nz e\n5"
          },
          {
            "tipo": "normal",
            "inputs": [
              "uno dos tres",
              "0",
              "cero"
            ],
            "expectedOutput": "uno\ncero tres\n3"
          },
          {
            "tipo": "borde",
            "inputs": [
              "solo",
              "0",
              "otro"
            ],
            "expectedOutput": "solo\notro\n1"
          },
          {
            "tipo": "borde",
            "inputs": [
              "uno uno",
              "1",
              "dos"
            ],
            "expectedOutput": "uno\ndos uno\n2"
          },
          {
            "tipo": "borde",
            "inputs": [
              "a b c",
              "2",
              "a"
            ],
            "expectedOutput": "c\na b\n3"
          }
        ]
      }
    ],
    "2": [
      {
        "titulo": "Programación de una feria vecinal",
        "enunciado_html_seguro": "<p>La organización publica un tablero al abrir la feria. La fila interna debe seguir reflejando el orden de llegada, aunque el tablero muestre una parte ordenada alfabéticamente.</p><h3>Contrato</h3><ol><li>Los puestos contienen identificadores en minúsculas separados por espacios. La lista original tiene al menos un puesto. Hay al menos una aparición de baja. Si se repite, retira solo la primera aparición.</li><li>Inserta nuevo en el índice posicion, contado desde cero sobre la lista después del retiro. El índice puede ser igual al largo de esa lista, lo que significa insertar al final.</li><li>Separa los primeros prioridad puestos del resto. Si prioridad supera el tamaño de la lista, todos tienen prioridad. Conserva el orden de esa parte y ordena alfabéticamente únicamente el resto para el tablero.</li><li>Imprime tres líneas con los prefijos exactos PRIORIDAD:, PUBLICO: y REGISTRO:. Usa un solo espacio entre nombres. REGISTRO conserva la lista editada tal como quedó antes de ordenarla. Si un grupo queda vacío, imprime solo su prefijo.</li></ol><p>Las variables llegan como texto. Resuelve con listas y operaciones de texto de este módulo. Comprueba tu programa con posiciones extremas y datos repetidos antes de entregar.</p><p><strong>Entrada</strong></p><pre>puestos = \"pan fruta libros agua\"\nbaja = \"fruta\"\nnuevo = \"tela\"\nposicion = \"1\"\nprioridad = \"2\"</pre><p><strong>Salida</strong></p><pre>PRIORIDAD: pan tela\nPUBLICO: agua libros\nREGISTRO: pan tela libros agua</pre>",
        "variables": [
          "puestos",
          "baja",
          "nuevo",
          "posicion",
          "prioridad"
        ],
        "entradaEjemplo": [
          "pan fruta libros agua",
          "fruta",
          "tela",
          "1",
          "2"
        ],
        "codigoInicial": "# Escribe tu código aquí.\n",
        "solucionReferencia": "fila = puestos.split()\nfila.remove(baja)\nfila.insert(int(posicion), nuevo)\nlimite = int(prioridad)\n# Solo la parte pública requiere ordenar. La lista editada se conserva.\nfrente = fila[:limite]\npublico = sorted(fila[limite:])\nprint(('PRIORIDAD: ' + ' '.join(frente)).rstrip())\nprint(('PUBLICO: ' + ' '.join(publico)).rstrip())\nprint('REGISTRO:', ' '.join(fila))",
        "testsOcultos": [
          {
            "tipo": "normal",
            "inputs": [
              "pan fruta libros agua",
              "fruta",
              "tela",
              "1",
              "2"
            ],
            "expectedOutput": "PRIORIDAD: pan tela\nPUBLICO: agua libros\nREGISTRO: pan tela libros agua"
          },
          {
            "tipo": "normal",
            "inputs": [
              "sur norte este oeste",
              "sur",
              "centro",
              "2",
              "1"
            ],
            "expectedOutput": "PRIORIDAD: norte\nPUBLICO: centro este oeste\nREGISTRO: norte este centro oeste"
          },
          {
            "tipo": "normal",
            "inputs": [
              "c b a z",
              "b",
              "d",
              "1",
              "2"
            ],
            "expectedOutput": "PRIORIDAD: c d\nPUBLICO: a z\nREGISTRO: c d a z"
          },
          {
            "tipo": "normal",
            "inputs": [
              "sol pan mar",
              "sol",
              "luz",
              "1",
              "1"
            ],
            "expectedOutput": "PRIORIDAD: pan\nPUBLICO: luz mar\nREGISTRO: pan luz mar"
          },
          {
            "tipo": "borde",
            "inputs": [
              "a a b",
              "a",
              "c",
              "2",
              "0"
            ],
            "expectedOutput": "PRIORIDAD:\nPUBLICO: a b c\nREGISTRO: a b c"
          },
          {
            "tipo": "borde",
            "inputs": [
              "b a b a",
              "b",
              "d",
              "0",
              "9"
            ],
            "expectedOutput": "PRIORIDAD: d a b a\nPUBLICO:\nREGISTRO: d a b a"
          },
          {
            "tipo": "borde",
            "inputs": [
              "z",
              "z",
              "q",
              "0",
              "1"
            ],
            "expectedOutput": "PRIORIDAD: q\nPUBLICO:\nREGISTRO: q"
          }
        ]
      },
      {
        "titulo": "Reprogramar dos funciones de cine",
        "enunciado_html_seguro": "<p>Dos salas reservan proyecciones de una misma cola. Ambas apuntan a posiciones de la cola original, pero los organizadores quieren mover algunos títulos restantes al final y conservar un registro de las dos reservas.</p><h3>Contrato</h3><ol><li>La cola tiene al menos dos títulos de una palabra y puede contener duplicados. Los índices a y b son enteros distintos y válidos, contados desde cero en la cola original. Guarda ambos títulos antes de quitar las dos posiciones. El orden de las reservas es A, luego B.</li><li>Sea restantes la lista después de retirar ambos títulos. El corte es un entero entre cero y el número de títulos restantes. Mueve los primeros corte títulos restantes al final, sin alterar el orden dentro de ninguna de las dos partes.</li><li>Forma la programación final con el estreno, la lista rotada y, al final, las dos reservas en orden A, B. No ordenes los títulos ni elimines duplicados.</li><li>Imprime cuatro líneas. La primera dice RESERVAS: y los dos títulos. La segunda dice ANTES: y la cola original. La tercera dice FUNCION: y la programación final. La cuarta dice VISTA: y los dos últimos títulos de la lista rotada en orden inverso, o todos si quedan menos de dos. Si la vista se queda sin títulos, imprime solo VISTA:.</li></ol><p>Las variables llegan como texto. Resuelve con listas y operaciones de texto de este módulo. Comprueba tu programa con posiciones extremas y datos repetidos antes de entregar.</p><p><strong>Entrada</strong></p><pre>cola = \"mar isla valle cerro luna\"\nindice_a = \"3\"\nindice_b = \"1\"\ncorte = \"1\"\nestreno = \"sol\"</pre><p><strong>Salida</strong></p><pre>RESERVAS: cerro isla\nANTES: mar isla valle cerro luna\nFUNCION: sol valle luna mar cerro isla\nVISTA: mar luna</pre>",
        "variables": [
          "cola",
          "indice_a",
          "indice_b",
          "corte",
          "estreno"
        ],
        "entradaEjemplo": [
          "mar isla valle cerro luna",
          "3",
          "1",
          "1",
          "sol"
        ],
        "codigoInicial": "# Escribe tu código aquí.\n",
        "solucionReferencia": "original = cola.split()\na, b = int(indice_a), int(indice_b)\nreservas = [original[a], original[b]]\nrestantes = original[:]\n# Retirar primero el índice mayor preserva la posición menor.\nposiciones = sorted([a, b], reverse=True)\nrestantes.pop(posiciones[0])\nrestantes.pop(posiciones[1])\nk = int(corte)\nrotada = restantes[k:] + restantes[:k]\nfuncion = [estreno] + rotada + reservas\nprint('RESERVAS:', ' '.join(reservas))\nprint('ANTES:', ' '.join(original))\nprint('FUNCION:', ' '.join(funcion))\nprint(('VISTA: ' + ' '.join(rotada[-2:][::-1])).rstrip())",
        "testsOcultos": [
          {
            "tipo": "normal",
            "inputs": [
              "mar isla valle cerro luna",
              "3",
              "1",
              "1",
              "sol"
            ],
            "expectedOutput": "RESERVAS: cerro isla\nANTES: mar isla valle cerro luna\nFUNCION: sol valle luna mar cerro isla\nVISTA: mar luna"
          },
          {
            "tipo": "normal",
            "inputs": [
              "a b c d e",
              "0",
              "4",
              "2",
              "z"
            ],
            "expectedOutput": "RESERVAS: a e\nANTES: a b c d e\nFUNCION: z d b c a e\nVISTA: c b"
          },
          {
            "tipo": "normal",
            "inputs": [
              "a b c d e f",
              "4",
              "2",
              "2",
              "g"
            ],
            "expectedOutput": "RESERVAS: e c\nANTES: a b c d e f\nFUNCION: g d f a b e c\nVISTA: b a"
          },
          {
            "tipo": "normal",
            "inputs": [
              "uno dos tres cuatro",
              "1",
              "2",
              "1",
              "nuevo"
            ],
            "expectedOutput": "RESERVAS: dos tres\nANTES: uno dos tres cuatro\nFUNCION: nuevo cuatro uno dos tres\nVISTA: uno cuatro"
          },
          {
            "tipo": "borde",
            "inputs": [
              "a a",
              "1",
              "0",
              "0",
              "b"
            ],
            "expectedOutput": "RESERVAS: a a\nANTES: a a\nFUNCION: b a a\nVISTA:"
          },
          {
            "tipo": "borde",
            "inputs": [
              "rojo rojo azul",
              "0",
              "2",
              "1",
              "verde"
            ],
            "expectedOutput": "RESERVAS: rojo azul\nANTES: rojo rojo azul\nFUNCION: verde rojo rojo azul\nVISTA: rojo"
          },
          {
            "tipo": "borde",
            "inputs": [
              "a b c d",
              "3",
              "0",
              "2",
              "a"
            ],
            "expectedOutput": "RESERVAS: d a\nANTES: a b c d\nFUNCION: a b c d a\nVISTA: c b"
          }
        ]
      }
    ]
  },
  "examenPapel": {
    "version": 1,
    "titulo": "Piloto en papel · Listas (Forma A y B)",
    "duracionMin": 60,
    "puntajeTotal": 100,
    "formas": {
      "A": [
        {
          "id": "m2-pa-1",
          "tipo": "traza",
          "titulo": "Seguimiento manual de lista",
          "puntaje": 20,
          "consigna": "Traza el estado de cola en cada línea y escribe la salida:\ncola = [\"pan\", \"leche\", \"cafe\"]\nprimero = cola.pop(0)\ncola.append(primero)\ncola.insert(1, \"te\")\nprint(cola[0], cola[-1], len(cola))",
          "pauta": [
            {
              "paso": "Tras pop(0) y append: ['leche', 'cafe', 'pan']",
              "pts": 8
            },
            {
              "paso": "Tras insert(1, 'te'): ['leche', 'te', 'cafe', 'pan']",
              "pts": 6
            },
            {
              "paso": "Salida exacta 'leche pan 4'",
              "pts": 6
            }
          ],
          "respuestaEjecutada": "leche pan 4"
        },
        {
          "id": "m2-pa-2",
          "tipo": "completar",
          "titulo": "Completar código",
          "puntaje": 20,
          "consigna": "Completa para imprimir las 2 mejores notas sin modificar notas:\nnotas = [60, 45, 70, 55]\nordenadas = ____(notas, reverse=True)\nprint(ordenadas[____], notas[0])",
          "pauta": [
            {
              "paso": "Usa sorted(notas, reverse=True) para no mutar notas",
              "pts": 12
            },
            {
              "paso": "Usa rebanado :2 para obtener [70, 60]",
              "pts": 8
            }
          ],
          "respuestaEjecutada": "[70, 60] 60"
        },
        {
          "id": "m2-pa-3",
          "tipo": "error",
          "titulo": "Explicar y corregir un error",
          "puntaje": 20,
          "consigna": "Explica el fallo y corrige para imprimir el último elemento:\nitems = [\"a\", \"b\"]\nprint(items[2])",
          "pauta": [
            {
              "paso": "Identifica IndexError por índice en base 0",
              "pts": 8
            },
            {
              "paso": "Explica que los índices válidos son 0 y 1 (o -2 y -1)",
              "pts": 6
            },
            {
              "paso": "Corrige a items[-1] (salida 'b')",
              "pts": 6
            }
          ],
          "respuestaEjecutada": "Error original: IndexError: list index out of range | Corregido: b"
        },
        {
          "id": "m2-pa-4",
          "tipo": "desarrollo",
          "titulo": "Problema de desarrollo · Fila de atención",
          "puntaje": 40,
          "consigna": "Contrato simple: recibe turnos (lista de str), baja (str), nuevo (str) y limite (int >= 0). Crea una copia fila; si baja está en fila elimina solo su primera aparición; agrega nuevo al final; ordena alfabéticamente solo los primeros limite elementos sin mutar fila. Imprime:\nATENCION: <ordenados>\nCOLA: <fila>",
          "pauta": [
            {
              "paso": "Copia turnos para no mutar la entrada original",
              "pts": 8
            },
            {
              "paso": "Verifica pertenencia antes de remove(baja) (maneja repetidos)",
              "pts": 10
            },
            {
              "paso": "Agrega nuevo y usa sorted(fila[:limite]) preservando fila",
              "pts": 14
            },
            {
              "paso": "Imprime ambas líneas con espacios simples",
              "pts": 8
            }
          ],
          "respuestaEjecutada": "Normal (['ana','luis','sol','mar'],'luis','eva',3) -> ATENCION: ana mar sol\\nCOLA: ana sol mar eva | Borde (['uno','uno'],'uno','dos',5) -> ATENCION: dos uno\\nCOLA: uno dos"
        }
      ],
      "B": [
        {
          "id": "m2-pb-1",
          "tipo": "traza",
          "titulo": "Seguimiento manual de lista",
          "puntaje": 20,
          "consigna": "Traza el estado de salas en cada línea y escribe la salida:\nsalas = [\"A\", \"B\", \"C\"]\nultima = salas.pop()\nsalas.insert(0, ultima)\nsalas.append(\"D\")\nprint(salas[0], salas[-1], len(salas))",
          "pauta": [
            {
              "paso": "Tras pop() e insert(0, ultima): ['C', 'A', 'B']",
              "pts": 8
            },
            {
              "paso": "Tras append('D'): ['C', 'A', 'B', 'D']",
              "pts": 6
            },
            {
              "paso": "Salida exacta 'C D 4'",
              "pts": 6
            }
          ],
          "respuestaEjecutada": "C D 4"
        },
        {
          "id": "m2-pb-2",
          "tipo": "completar",
          "titulo": "Completar código",
          "puntaje": 20,
          "consigna": "Completa para imprimir los 2 menores tiempos sin mutar tiempos:\ntiempos = [18, 12, 25, 15]\nmejores = ____(tiempos)\nprint(mejores[____], tiempos[0])",
          "pauta": [
            {
              "paso": "Usa sorted(tiempos) para preservar tiempos",
              "pts": 12
            },
            {
              "paso": "Usa rebanado :2 para obtener [12, 15]",
              "pts": 8
            }
          ],
          "respuestaEjecutada": "[12, 15] 18"
        },
        {
          "id": "m2-pb-3",
          "tipo": "error",
          "titulo": "Explicar y corregir un error",
          "puntaje": 20,
          "consigna": "Explica por qué res vale None y xs cambió, y corrige para conservar xs:\nxs = [3, 1, 2]\nres = xs.sort()\nprint(res, xs)",
          "pauta": [
            {
              "paso": "Explica que .sort() ordena in-place y devuelve None",
              "pts": 10
            },
            {
              "paso": "Corrige usando res = sorted(xs)",
              "pts": 10
            }
          ],
          "respuestaEjecutada": "Original: res=None, xs=[1, 2, 3] | Corregido: [1, 2, 3] [3, 1, 2]"
        },
        {
          "id": "m2-pb-4",
          "tipo": "desarrollo",
          "titulo": "Problema de desarrollo · Cola de despacho",
          "puntaje": 40,
          "consigna": "Contrato simple: recibe pedidos (lista de str), cancelado (str), urgente (str) y k (int >= 0). Copia pedidos a cola; si cancelado está en cola quita su primera aparición; inserta urgente al inicio; ordena los primeros k sin alterar cola. Imprime:\nDESPACHO: <ordenados>\nORDEN: <cola>",
          "pauta": [
            {
              "paso": "Copia pedidos sin mutar entrada",
              "pts": 8
            },
            {
              "paso": "Valida cancelado in cola antes de remove (evita ValueError)",
              "pts": 10
            },
            {
              "paso": "Inserta urgente al inicio y usa sorted(cola[:k])",
              "pts": 14
            },
            {
              "paso": "Imprime ambas líneas en formato exacto",
              "pts": 8
            }
          ],
          "respuestaEjecutada": "Normal (['p1','p2','p3'],'p2','p9',2) -> DESPACHO: p1 p9\\nORDEN: p9 p1 p3 | Borde (['x'],'y','z',4) -> DESPACHO: x z\\nORDEN: z x"
        }
      ]
    }
  }
};
