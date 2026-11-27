# Soluciones Upegui Design System

Fuente de verdad: `app/lib/theme.ts` (`solucionesUpeguiDesign`, expuesto como `theme.brand`).
Referencia visual: dashboards administrativos tipo Lodgify (Figma community) + lenguaje Apple: lienzo gris claro, superficies blancas con borde fino, navegacion lateral con pastilla activa, verde sobrio para acciones y dorado solo como acento.

## Paleta

| Rol | Token | Valor |
|---|---|---|
| Lienzo | `semantic.canvas` | `#f5f5f7` |
| Superficie | `semantic.surface` | `#ffffff` |
| Texto | `semantic.textPrimary` / `textSecondary` / `textMuted` | `#1d1d1f` / `#6e6e73` / `#86868b` |
| Borde | `semantic.borderSubtle` / `borderStrong` | `#e5e5ea` / `#d2d2d7` |
| Accion | `semantic.brandPrimary` (hover `brandPrimaryHover`) | `#0e7a3a` (`#0a5c2c`) |
| Fondo de accion | `semantic.brandPrimarySoft` / `brandPrimarySubtle` | `#e6f4ea` / `#f1f8f3` |
| Acento | `semantic.brandAccent` / `brandAccentSoft` | `#e8b923` / `#fdf6e3` |
| Estados | `danger` `warning` `info` (+ `*Soft`) | `#c5221f` `#8a5300` `#0066cc` |

## Tipografia

- Web: SF Pro en dispositivos Apple (`-apple-system`), Inter en el resto (cargada en `app/+html.tsx`).
- Pesos: 400 texto, 500 etiquetas, 600 titulares y botones, 700 titulos. No usar 800/900.
- Tracking negativo leve en titulos (`typography.title`, `typography.display`); mayusculas con `letterSpacing` maximo 0.4.

## Forma

- Radios: `radius.sm` 10 (controles), `radius.md` 14 (inputs), `radius.lg` 18 (tarjetas), `radius.xl` 22. Pills solo para chips y estados.
- Elevacion: borde **o** sombra, no ambos. `shadow.card` para tarjetas, `shadow.modal` para dialogos.

## Patrones obligatorios

- **Formularios de creacion/edicion**: siempre en `FormModal` (`app/components/form-modal.tsx`). En escritorio es un dialogo centrado; en movil (<720px) una hoja inferior con agarradera. Los editores aceptan `embedded` para omitir su propio encabezado dentro del modal.
- **Navegacion**: escritorio web (>=1080px) usa `RoleDesktopShell` + `AppSidebar` para los tres roles (admin, operaciones, cliente). Movil usa la tab bar compartida `getTabBarOptions()`.
- **Layouts responsivos**: `getResponsiveLayout(width)` para padding, ancho maximo y columnas.

## Regla

Colores, bordes, radios y sombras nuevos salen de `theme.brand`; no escribir hex en componentes nuevos.
