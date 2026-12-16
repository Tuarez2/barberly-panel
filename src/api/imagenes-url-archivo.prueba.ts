// Guardia de imagenes del panel: falla si alguna etiqueta <img> usa una URL de archivo
// (urlPortada, urlFoto, urlFotoReferencia o variable derivada) sin pasar por urlArchivo(...).
// Evita que vuelvan a romperse las imagenes con rutas relativas /api/v1/almacen/... en otro origen.
import { describe, expect, it } from 'vitest';

const archivosFuente = import.meta.glob<string>('../**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});

// Extrae las expresiones `src={...}` de cada etiqueta `<img ...>` respetando llaves anidadas.
function extraerExpresionesSrc(codigo: string): string[] {
  const expresiones: string[] = [];
  const inicioImg = /<img\b/g;
  let coincidencia: RegExpExecArray | null;

  while ((coincidencia = inicioImg.exec(codigo)) !== null) {
    let i = coincidencia.index + coincidencia[0].length;
    let profundidadLlaves = 0;
    let enComilla: '"' | "'" | '`' | null = null;
    const inicioTag = i;

    while (i < codigo.length) {
      const c = codigo[i]!;
      if (enComilla) {
        if (c === '\\') {
          i += 2;
          continue;
        }
        if (c === enComilla) enComilla = null;
      } else if (c === '"' || c === "'" || c === '`') {
        enComilla = c;
      } else if (c === '{') {
        profundidadLlaves += 1;
      } else if (c === '}') {
        profundidadLlaves -= 1;
      } else if (c === '>' && profundidadLlaves === 0) {
        break;
      }
      i += 1;
    }

    const atributos = codigo.slice(inicioTag, i);
    const inicioSrc = /\bsrc\s*=\s*\{/.exec(atributos);
    if (!inicioSrc) continue;

    let j = inicioSrc.index + inicioSrc[0].length;
    let nivel = 1;
    let comilla: '"' | "'" | '`' | null = null;
    const inicioExpr = j;
    while (j < atributos.length && nivel > 0) {
      const c = atributos[j]!;
      if (comilla) {
        if (c === '\\') {
          j += 2;
          continue;
        }
        if (c === comilla) comilla = null;
      } else if (c === '"' || c === "'" || c === '`') {
        comilla = c;
      } else if (c === '{') {
        nivel += 1;
      } else if (c === '}') {
        nivel -= 1;
        if (nivel === 0) break;
      }
      j += 1;
    }
    expresiones.push(atributos.slice(inicioExpr, j).trim());
  }

  return expresiones;
}

function hallazgosSinUrlArchivo(ruta: string, codigo: string): string[] {
  const hallazgos: string[] = [];
  for (const expr of extraerExpresionesSrc(codigo)) {
    const portadaLocal =
      (ruta === '../componentes/marco-acceso.tsx' || ruta === '../pantallas/para-barberias.tsx') &&
      expr === '`${import.meta.env.BASE_URL}foto-portada.webp`';
    const capturasLocales =
      ruta === '../pantallas/para-barberias.tsx' &&
      expr === '`${import.meta.env.BASE_URL}imagenes-comerciales/${vista.imagen}`';
    if (!portadaLocal && !capturasLocales && !/\burlArchivo\s*\(/.test(expr)) {
      hallazgos.push(`${ruta}: <img src={${expr}}> no pasa por urlArchivo(...)`);
    }
  }
  return hallazgos;
}

describe('Guardia de urlArchivo en imagenes del panel', () => {
  it('todas las etiquetas <img> de produccion pasan su src por urlArchivo(...)', () => {
    const produccion = Object.entries(archivosFuente).filter(
      ([ruta]) => !ruta.includes('.prueba.') && !ruta.includes('/pruebas/'),
    );

    const archivosConImg = produccion.filter(([, codigo]) => /<img\b/.test(codigo));
    expect(archivosConImg.length).toBeGreaterThanOrEqual(5);

    const hallazgos = archivosConImg.flatMap(([ruta, codigo]) =>
      hallazgosSinUrlArchivo(ruta, codigo),
    );
    expect(hallazgos).toEqual([]);
  });

  it('detecta imagenes que usan urlPortada, urlFoto o urlFotoReferencia sin urlArchivo', () => {
    expect(
      hallazgosSinUrlArchivo('a.tsx', '<img src={barberia.urlPortada} alt="" />'),
    ).toHaveLength(1);
    expect(hallazgosSinUrlArchivo('b.tsx', '<img src={barbero.urlFoto} alt="" />')).toHaveLength(1);
    expect(
      hallazgosSinUrlArchivo('c.tsx', '<img src={cita.urlFotoReferencia} alt="" />'),
    ).toHaveLength(1);
    expect(hallazgosSinUrlArchivo('d.tsx', '<img src={foto} alt="" />')).toHaveLength(1);
    expect(
      hallazgosSinUrlArchivo('ok.tsx', '<img src={urlArchivo(barberia.urlPortada)} alt="" />'),
    ).toEqual([]);
  });
});
