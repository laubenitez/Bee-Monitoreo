# HoneySight · Bee-Monitoreo

Prototipo de un panel web para monitorear colmenas y el estado de sus sensores, pensado para la Finca Santa Marta (San Cristóbal, Medellín).

> **Modo demostración:** todos los datos son simulados. Todavía no hay sensores, API ni base de datos conectados.

## Secciones

| Sección | Para qué sirve |
| --- | --- |
| Resumen | Estado general del apiario, variables, colmenas y alertas recientes |
| Colmenas | Buscar, filtrar, registrar y revisar cada colmena |
| Sensores | Ver si cada equipo está operativo, requiere atención o está sin señal |
| Alertas | Problemas detectados, su significado y la acción sugerida |
| Inspecciones | Registro de las visitas del apicultor |
| Reportes | Tendencias de 24 horas, 7 y 14 días, con exportación a CSV |
| Configuración | Datos del apiario, avisos y umbrales |

## Qué se monitorea

| Variable | Sensor previsto |
| --- | --- |
| Temperatura | DS18B20 |
| Humedad | SHT31 |
| Sonido | Micrófono MEMS |
| Peso | Celdas de carga y HX711 |
| Actividad en la entrada (piquera) | ESP32-CAM |

## Tecnologías

- Next.js 16 (App Router), React 19 y TypeScript
- Tailwind CSS 4
- Recharts y Lucide

## Cómo ejecutarlo

Requiere Node.js 20.9 o superior y conexión a internet (la fuente del logo se descarga de Google Fonts).

```bash
npm install
npm run dev
```

Luego abre [http://localhost:3000](http://localhost:3000).

## Estructura

```text
app/
  page.tsx           Navegación y sección Resumen
  components/
    sections/        Las demás secciones
    dashboard/       Gráficas y animaciones
  types/             Tipos de datos
public/              Imágenes y fuentes
```

## Estado actual y pendientes

- Cada sección tiene sus propios datos de ejemplo, a propósito, para mostrar distintos tipos de alertas y situaciones. Por eso los valores no coinciden entre secciones.
- Inspecciones y Configuración se guardan solo en el navegador. Los umbrales de Configuración aún no afectan las demás secciones.
- Las colmenas registradas y las alertas revisadas se pierden al cambiar de sección.
- `npm run build` falla mientras `app/api/alertas/route.ts` y `app/api/lecturas/route.ts` estén vacíos.
- Falta implementar: API, base de datos PostgreSQL, comunicación MQTT con los ESP32, validación de lecturas y simulador.