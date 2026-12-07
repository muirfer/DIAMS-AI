# Guía de mantenimiento unificado: S1 → S2 (`prototype/creation_update_form`)

> **Importante:** No edites manualmente los archivos `.html` dentro de `prototype/creation_update_form/` (**S2**). Todo su contenido (HTML limpio, bloques `<style>` filtrados y los scripts de UI) se genera automáticamente desde **S1** y `tools/`.

---

## 1. Arquitectura general

| Capa | Ubicación | Propósito | ¿Se edita manualmente? |
| :--- | :--- | :--- | :--- |
| **S1 — Pantallas runtime** | `pim_new_creation_*.html`, `pim_new_fullview_details_*.html` | Pantallas funcionales de prueba y visualización | **Sí** |
| **S1 — Paneles de formulario** | `views/pim_creation_details_*.html`, `views/pim_fullview_details_*.html` | Contenido de pestañas/subpaneles inyectado por `App.ViewLoader` | **Sí** |
| **S1 — Partials compartidos** | `views/shared/pim_*.html` | Modales, barras de pestañas, tarjetas superiores y paneles reutilizados entre varias pantallas `pim_new_*.html` | **Sí** |
| **S1 — Estilos compartidos** | `css/views/fullview_details.css` | Única hoja de estilos para S1 y fuente del recorte automático de `<style>` para S2 | **Sí** |
| **Configuración del generador** | `tools/prototype.manifest.json`, `tools/prototype/templates/`, `tools/prototype/scripts/`, `tools/build_prototype.ps1` | Mapeo declarativo S1 → S2, plantillas estructurales nivel 0/1 y scripts únicamente de UI | **Solo al agregar/quitar archivos o scripts UI** |
| **S2 — Handoff para desarrolladores** | `prototype/creation_update_form/` | Código HTML descompuesto en niveles `0`, `1` y `2` sin JS de runtime ni eventos `on*`, con `<style>` acotado por archivo | **No (autogenerado)** |

---

## 2. Comando de regeneración de S2

Ejecutá desde la raíz del repositorio (`DIAMS-AI`):

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\build_prototype.ps1
```

### Modo validación sin escribir archivos (`-CheckOnly`)

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\build_prototype.ps1 -CheckOnly
```

### Qué verificar en el reporte final

```text
================ Prototype Build Report ================
  Files generated:       103
  Orphaned S2 files:     0
  Leaked on* handlers:   0
  CSS rules covered:     347 / 347
========================================================
```

- **`Orphaned S2 files: 0`**: confirma que no quedaron archivos `.html` viejos en `prototype/creation_update_form/` sin referenciar en el manifiesto.
- **`Leaked on* handlers: 0`**: confirma que ningún atributo inline (`onclick`, `onchange`, `oninput`, etc.) se filtró a S2.
- **`CSS rules covered`**: muestra cuántas reglas de `css/views/fullview_details.css` fueron asignadas a algún archivo de S2. Si aparece alguna regla bajo `Unmatched CSS rules`, revisá la sección **6. Solución de casos comunes**.

---

## 3. Escenario A: Actualizar contenido existente en S1

### A1. Modificar HTML en un panel (`views/pim_*.html`) o partial compartido (`views/shared/pim_*.html`)
1. Editá directamente el archivo correspondiente en `views/` o `views/shared/`.
2. **Mantené intactos los comentarios marcadores** `<!-- Start - Subpanel - ... -->` y `<!-- End - Subpanel - ... -->` (o el `id="..."` si se extrae por ID), ya que el generador los usa para delimitar cada subpanel.
3. Ejecutá:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\tools\build_prototype.ps1
   ```
4. Verificá que el reporte final muestre `0` errores, `0` handlers `on*` filtrados y cobertura CSS completa.

### A2. Modificar o agregar estilos en `css/views/fullview_details.css`
1. Editá `css/views/fullview_details.css` manteniendo la estructura de secciones (`1.1`–`1.5`, `2.1`–`2.13`, `3.1`–`3.2`) y comentarios `/* Target: ... */`.
2. Tené en cuenta cómo se distribuyen automáticamente las reglas:
   - **Sección `1.1`** (layout general) → se inyecta en `0_main_layout.html`.
   - **Secciones `1.4` y `1.5`** (clases estándar de formulario y helpers) → se inyectan en `0_form_common.html`.
   - **Resto de las secciones (`1.2`, `1.3`, `2.x`, `3.x`)** → se inyectan automáticamente **solo** en los archivos nivel 1 y nivel 2 cuyo HTML utilice los `#id` / `.class` (y etiquetas estructurales) de cada regla.
   - **`@keyframes`** → se inyectan automáticamente en cualquier archivo cuyas reglas CSS los referencien vía `animation:`.
3. Ejecutá `.\tools\build_prototype.ps1`.
4. Si la nueva clase solo se inyecta dinámicamente por JS en runtime (no aparece en el HTML estático), agregala en `extraCssTokens` del archivo correspondiente en `tools/prototype.manifest.json` (por ejemplo, como `.hdate` o `.ai-popover`) y volvé a ejecutar el script.

### A3. Modificar un modal o bloque de nivel 1 compartido en `views/shared/`
Los siguientes bloques compartidos ya viven en `views/shared/` y se cargan automáticamente en todas las pantallas S1 que los referencian vía `App.ViewLoader.loadViews(...)`:

| Archivo en `views/shared/` | Usado en S1 | Referenciado en S2 |
| :--- | :--- | :--- |
| `pim_creation_nav_tabs.html` | 7 pantallas `pim_new_creation_details_*.html` | `creation/1_right_section_2_first_navigation_level.html` |
| `pim_fullview_nav_tabs.html` | `pim_new_fullview_details.html` + `update_s1..s5` | — (update S2 usa `reactivation_s1`) |
| `pim_creation_reactivation_panel.html` | 7 pantallas `pim_new_creation_details_*.html` | `creation/1_right_section_1_reactivation_details.html` |
| `pim_creation_top_card.html` | 6 pantallas `pim_new_creation_details_*.html` (todas menos `supplier_vi`) | `creation/1_left_section_1_top_main_information.html` |
| `pim_update_top_card.html` | 6 pantallas `pim_new_fullview_details_update_s1..s6.html` | — (update S2 usa template propio) |
| `pim_modal_update_history.html` | `pim_new_fullview_details_update_s1.html` | `update/1_top_toolbar_buttons.html` |
| `pim_modal_update_history_placeholder.html` | 12 pantallas (`creation_*`, `reactivation_s1`, `update_s3..s6`) | — |
| `pim_modal_update_confirm_creation.html` | 7 pantallas `pim_new_creation_details_*.html` | — |
| `pim_modal_update_confirm_review.html` | 5 pantallas `update_s2..s6` | — |
| `pim_modal_update_reject_all_sap.html` | 3 pantallas `update_s4..s6` | — |
| `pim_modal_update_reject_all_std.html` | `update_s3` + `reactivation_s1` | — |
| `pim_modal_update_details_ber.html` | `creation_mds_ber` + `update_s6` | `creation/1_left_section_2_accordion_4_ber_status.html` y `update/1_left_section_2_accordion_3_ber_status.html` |
| `pim_modal_update_details_creation_ce.html` | `ce_cec`, `ce_cer`, `supplier_gdsn`, `supplier_vi` | `creation/1_left_section_2_accordion_2_updates_section_1_summary.html` |
| `pim_modal_update_details_creation_cm.html` | `cm_cmr`, `mds_ber` | — |
| `pim_modal_update_details_update_review.html` | `update_s4`, `update_s5`, `update_s6` | `update/1_left_section_2_accordion_2_updates_section_1_summary.html` |

Solo editás el archivo en `views/shared/` y ejecutás `.\tools\build_prototype.ps1`.

### A4. Modificar la estructura base de nivel 0 o nivel 1 (placeholders, comentarios de ensamble o templates)
Si el cambio afecta a una plantilla estructural de S2 (por ejemplo, `0_main_layout.html`, `0_form_common.html`, barras de botones o resumen de estados sin lógica runtime):
1. Editá la plantilla correspondiente en `tools/prototype/templates/`.
2. Si el cambio afecta a uno de los 2 scripts únicamente de UI, editá el archivo en `tools/prototype/scripts/` (`0_form_common.js` o `update_uom_gtin_datatable.js`).
3. Ejecutá `.\tools\build_prototype.ps1`.

---

## 4. Escenario B: Agregar nuevo contenido en S1

### B1. Agregar un nuevo subpanel dentro de un panel existente (ej. una nueva sección en `views/pim_fullview_details_pPrices.html`)
1. Agregá el HTML del nuevo subpanel en el archivo `views/pim_*.html` rodeado por marcadores únicos:
   ```html
   <!-- Start - Subpanel - Mi nueva seccion -->
   <div id="section6" class="row mt-5">
       ...
   </div>
   <!-- End - Subpanel - Mi nueva seccion -->
   ```
2. Agregá sus estilos (si tiene) en `css/views/fullview_details.css`.
3. Registrá el nuevo archivo S2 en `tools/prototype.manifest.json` dentro de `"files"`:
   ```json
   {
     "output": "update/2_Prices_section_6_mi_nueva_seccion.html",
     "level": 2,
     "contextTokens": ["#pPrices"],
     "parts": [
       {
         "type": "marker",
         "source": "views/pim_fullview_details_pPrices.html",
         "start": "<!-- Start - Subpanel - Mi nueva seccion -->",
         "end": "<!-- End - Subpanel - Mi nueva seccion -->"
       }
     ]
   }
   ```
   > Nota: `contextTokens` solo es necesario si las reglas CSS de ese subpanel dependen de un ID contenedor padre definido fuera del fragmento (como `#pPrices`, `#pChangeMain`, `#pChangeDet` o `#pBerMain`).
4. Si corresponde referenciar el nuevo archivo en el esquema de paneles nivel 1, actualizá el comentario de inserción en `tools/prototype/templates/creation/1_right_section_3_panels.html` o `tools/prototype/templates/update/1_right_section_3_panels.html`.
5. Ejecutá `.\tools\build_prototype.ps1`.

### B2. Agregar un nuevo modal asociado a una sección existente
1. Agregá el modal en S1 (en `views/pim_*.html` o en `views/shared/pim_modal_*.html` si lo comparten varias pantallas).
2. En `tools/prototype.manifest.json`, agregá un bloque nuevo al array `"parts"` del archivo S2 correspondiente (usando `"type": "marker"` o `"type": "elementById"`):
   ```json
   {
     "type": "elementById",
     "source": "views/shared/pim_modal_nuevo.html",
     "id": "modal_nuevo",
     "commentBefore": "<!-- Start Modal - Nuevo -->",
     "commentAfter": "<!-- End Modal - Nuevo -->"
   }
   ```
3. Ejecutá `.\tools\build_prototype.ps1`.

### B3. Agregar un nuevo script únicamente de UI a un archivo S2
1. Guardá el script en `tools/prototype/scripts/mi_script_ui.js`.
2. Agregá `"script": "tools/prototype/scripts/mi_script_ui.js"` en la entrada del archivo dentro de `tools/prototype.manifest.json`.
3. Ejecutá `.\tools\build_prototype.ps1`.

---

## 5. Escenario C: Eliminar contenido de S1

### C1. Eliminar campos o bloques internos dentro de un subpanel
1. Eliminá el HTML del archivo en S1 (`views/pim_*.html` o `views/shared/*.html`).
2. Si dejaste clases CSS sin uso en `css/views/fullview_details.css`, eliminalas también.
3. Ejecutá `.\tools\build_prototype.ps1`. El archivo S2 se regenerará automáticamente sin esos campos ni esas reglas CSS.

### C2. Eliminar un subpanel completo (y su archivo S2 asociado)
1. Eliminá el bloque del subpanel en el archivo `views/pim_*.html` correspondiente (y sus reglas CSS obsoletas en `css/views/fullview_details.css`).
2. Eliminá la entrada de ese archivo en `tools/prototype.manifest.json`.
3. Eliminá el comentario de inserción en `tools/prototype/templates/.../1_right_section_3_panels.html` (si aplicaba).
4. Eliminá el archivo `.html` viejo dentro de `prototype/creation_update_form/`.
   - Si te olvidás este paso, al correr `.\tools\build_prototype.ps1` el reporte te avisará listándolo bajo **`Orphaned S2 files`**.
5. Ejecutá `.\tools\build_prototype.ps1` y confirmá `Orphaned S2 files: 0`.

---

## 6. Solución de casos comunes

| Síntoma al ejecutar `build_prototype.ps1` | Causa probable | Cómo resolverlo |
| :--- | :--- | :--- |
| `Start marker not found` / `End marker not found` | Se renombró o borró un comentario `<!-- Start/End - Subpanel - ... -->` en S1 | Restaurá el comentario en S1 o actualizá `start`/`end` en `tools/prototype.manifest.json` |
| `Element with id='...' not found` | Se cambió el `id` de un modal/contenedor o se movió a `views/shared/` | Actualizá `source` o `id` en `tools/prototype.manifest.json` |
| `Unmatched CSS rules (N)` | Hay una regla en `css/views/fullview_details.css` que usa una clase inyectada solo por JS (no presente en HTML estático) o quedó obsoleta | Si se usa vía JS, agregá esa clase a `extraCssTokens` en `tools/prototype.manifest.json`; si ya no se usa, eliminala de `fullview_details.css` |
| `Orphaned S2 files (N)` | Existe un archivo `.html` en `prototype/creation_update_form/` que no figura en `tools/prototype.manifest.json` | Borrá el archivo viejo de S2 (si fue eliminado) o agregalo al manifiesto (si es nuevo) |
| `Leaked on* handlers` | Apareció un atributo de evento nuevo no contemplado en la lista de sanitización | Revisá el warning con el nombre del atributo y agregalo a `$eventPattern` en `tools/build_prototype.ps1` |
