# Mood Case (fundas) — modelo de stock y diseños · hand-over para el backend

> **Implementado (18/12/2026):** tablas `mc_*` (migración `prisma/migrations/20261220120000_mood_case_stock/`,
> NO aplicada en Supabase todavía) y lógica en `src/lib/fundas/stock.ts` (probada en una base local).
> Precio único de sublimadas: **$35.000**. Falta conectar checkout/webhook/panel (ver sección 9).
>
> **Estado:** comportamiento **confirmado por la dueña (Celeste Almendros) el 14/12/2026**, con
> algunos puntos todavía a aclarar. Ver sección 7 ("Respuestas de la dueña").
> **No se cambió `prisma/schema.prisma` ni se migró nada.** Todo lo de "Propuesta" necesita OK
> explícito del usuario antes de tocar el esquema o la base real (Supabase).
>
> Escrito por la sesión de frontend/diseño de `/fundas`. Para el lado visual ver
> `src/app/(fundas)/fundas/` y `src/components/fundas/`.

## 1. Idea central (una línea)

**El diseño es infinito; lo finito es la funda lisa (tipo + modelo).** Un pedido consume
1 unidad de stock de la combinación *(tipo, modelo)* elegida, sin importar qué diseño se
aplique encima.

## 2. Conceptos

| Concepto | Qué es | ¿Se agota? | Ejemplo |
|---|---|---|---|
| **Diseño** | Lo que se publica en la tienda: nombre, fotos, descripción (y precio, ver pregunta 3). Es el "producto" que ve el cliente. | **No** (infinito) | "Lunares Chocolate" |
| **Tipo de funda** | Acabado de la funda lisa. Hoy: `MATE` o `BRILLOSA`. | — | Brillosa |
| **Modelo** | Modelo de iPhone al que calza la funda. Lista editable (salen modelos nuevos cada año). | — | iPhone 16, iPhone 16 Pro Max, iPhone 14 |
| **Funda (stock)** | Combinación **(tipo, modelo)** con una cantidad finita. Se compra en lotes. | **Sí** | Brillosa · iPhone 16 → 5 u. |

Reglas:

1. Todo diseño es válido para **cualquier** tipo y modelo, **siempre que haya stock de esa
   combinación específica**.
2. El stock es **compartido entre todos los diseños**: si "Brillosa · iPhone 16" tiene 5, entre
   *todos* los diseños sumados se pueden vender 5.
3. Cuando la dueña compra un lote, **suma** al stock de esa combinación
   (ej. "compré 5 brillosas iPhone 16" → `+5`), y de inmediato todas las publicaciones pueden
   vender 5 más en esa opción. No se carga stock por diseño.
4. Cada venta descuenta `1 × cantidad` de la combinación elegida.
5. Un diseño nunca se "agota" por sí solo: solo puede quedar sin opciones disponibles si **todas**
   las combinaciones (tipo, modelo) están en 0.

### Ejemplo

Stock: Brillosa·iPhone 16 = **5**, Mate·iPhone 16 = **3**, Brillosa·iPhone 15 = **0**.

- Cliente A compra "Lunares" Brillosa iPhone 16 → queda 4.
- Cliente B compra "Flores" Brillosa iPhone 16 → queda 3 (para **todos** los diseños).
- Brillosa iPhone 15 (0): se ve "Sin stock" en todos los diseños; Mate iPhone 15 es otra combinación.
- La dueña compra +10 Brillosa iPhone 15 → todos los diseños pasan a poder venderla.

## 3. Cómo funciona hoy el sistema (puntos de integración reales)

Leído del código actual — el modelo de fundas **no encaja** tal cual en lo existente:

- `Product` tiene `quantity` (stock **por producto**) e `isUsed`. Para fundas el stock **no** es por
  producto, así que `Product.quantity` no sirve para esto (un diseño se podría dejar con
  `quantity = null` = sin control propio).
- `src/lib/store/cart-store.ts`: cada línea del carrito se identifica por **`productId`**
  (`addItem`, `removeItem`, `setQuantity` buscan por `productId`) y trae un `maxQuantity` fijo.
  Con variantes, el mismo diseño con distinto (tipo, modelo) son **líneas distintas**, y dos
  diseños con el mismo (tipo, modelo) **comparten** tope.
- `src/app/(storefront)/checkout/actions.ts` (~l.45-70): para sellados valida
  `product.quantity >= item.quantity` **al iniciar el checkout**, pero **no reserva**: solo reserva
  (status `RESERVED` + `reservedAt`) las unidades únicas usadas (~l.91-99).
- `src/app/api/webhooks/mercadopago/route.ts` (~l.55-70): el descuento
  (`quantity: { decrement }`) ocurre **recién cuando Mercado Pago aprueba**. Entre medio hay una
  ventana donde dos clientes pueden pagar "la última" funda → sobreventa. Con fundas finitas y
  compartidas entre muchísimos diseños esa ventana importa más (ver pregunta 4).
- `OrderItem` guarda `productId`, `price`, `quantity`: **no tiene dónde guardar tipo + modelo**.
  Sin eso, la dueña no sabe qué funda lisa usar para imprimir el diseño.
- Admin de pedidos (Kanban, `/admin/pedidos`): hay que mostrar **diseño + tipo + modelo** en cada
  pedido (es lo que ella necesita para fabricar).

## 4. Propuesta de modelo de datos (NO aplicada — requiere OK del usuario)

```prisma
enum CaseFinish { MATE BRILLOSA }

// Modelos de iPhone: tabla editable desde el admin (no hardcodear: salen nuevos cada año).
model CaseModel {
  id     String      @id @default(cuid())
  name   String      // "iPhone 16 Pro Max"
  slug   String      @unique
  order  Int         @default(0)
  active Boolean     @default(true)
  stocks CaseStock[]
}

// Stock de la funda lisa: una fila por (tipo, modelo).
model CaseStock {
  id        String      @id @default(cuid())
  finish    CaseFinish
  modelId   String
  model     CaseModel   @relation(fields: [modelId], references: [id])
  quantity  Int         @default(0)   // disponibles
  reserved  Int         @default(0)   // apartadas por checkouts en curso (si se opta por reserva)
  movements CaseStockMovement[]

  @@unique([finish, modelId])
}

// Historial: auditable, permite corregir y ver de dónde salió cada cambio.
model CaseStockMovement {
  id        String    @id @default(cuid())
  stockId   String
  stock     CaseStock @relation(fields: [stockId], references: [id])
  delta     Int       // +5 compra de lote, -1 venta, ±n ajuste, +n liberación/devolución
  reason    String    // PURCHASE | SALE | RESERVE | RELEASE | ADJUSTMENT | RETURN
  orderId   String?
  note      String?
  userId    String?   // quién lo hizo (admin)
  createdAt DateTime  @default(now())
}

// OrderItem: guardar la variante elegida (nullable para no romper pedidos viejos).
//   caseFinish  CaseFinish?
//   caseModelId String?     (+ snapshot de texto del nombre del modelo por si se renombra)
```

- **Diseños = `Product`** en la categoría con slug `fundas` (reutiliza admin de productos, fotos
  en Supabase, slugs, SEO), con `isUsed = false` y `quantity = null` ("sin stock propio").
  Alternativa: tabla `CaseDesign` aparte si se prefiere no mezclar. Decisión para el backend/usuario.
- El **precio** hoy vive en `Product.price` (ver pregunta 3 si varía por tipo/modelo).

## 5. Flujos que hay que implementar

1. **Admin → "Stock de fundas"** (pantalla nueva): grilla *modelo × tipo* con cantidad actual;
   acción **"Compré +N"** (crea `CaseStockMovement PURCHASE` y suma `quantity`); ajuste ± con
   motivo; historial. ABM de modelos (`CaseModel`).
2. **Tienda → disponibilidad:** una consulta que devuelva, por (tipo, modelo), cuántas hay
   *disponibles* (`quantity - reserved`). El front usa esto para habilitar/deshabilitar opciones.
3. **Carrito:** línea = `(productId, finish, modelId)`. El tope de una línea =
   disponibles de su (tipo, modelo) **menos** lo que ya hay en otras líneas del mismo
   (tipo, modelo). Requiere extender `CartItem` (por ej. `variant?: { finish; modelId; label }` y
   una `lineId`) — `cart-store.ts` es **compartido** con el storefront principal: los usados siguen
   iguales (sin `variant`).
4. **Checkout:** validar stock por (tipo, modelo) **sumando todas las líneas** que lo comparten;
   grabar variante en `OrderItem`.
5. **Descuento de stock:** hacerlo **atómico** para no sobrevender, p. ej.
   `UPDATE "CaseStock" SET quantity = quantity - $n WHERE id = $id AND quantity >= $n` y verificar
   filas afectadas, dentro de la transacción. Recomendado: **reservar al iniciar el checkout**
   (como los usados) con expiración, y confirmar al aprobarse el pago; liberar si se rechaza/cancela
   o expira. La limpieza de pendientes ya existe para pedidos (`self-cleaning pending orders`):
   reutilizarla.
6. **Admin pedidos:** mostrar diseño + tipo + modelo en la tarjeta y el detalle; incluirlos en el
   mail de comprobante (`src/lib/email.ts`).
7. **Devoluciones/cancelaciones** de un pedido pagado (botón de arrepentimiento): decidir si la
   funda vuelve al stock (`RETURN`) — ver pregunta 6.

## 6. Contrato que espera el frontend (para no romper `/fundas`)

Hoy el front (`src/lib/queries/fundas.ts`, `src/lib/fundas/types.ts`) trata cada funda como un
`Product` con stock propio y **detecta el modelo por texto** en el nombre (`detectModels`). Eso es
provisorio. Con este modelo el front necesita:

```ts
type CaseFinish = "MATE" | "BRILLOSA";
type CaseOption = { finish: CaseFinish; modelId: string; modelName: string; available: number };

// lista de diseños (infinitos, sin cantidad)
getFundaDesigns(): Promise<Design[]>            // { id, slug, name, description, price, images[] }
// disponibilidad compartida
getCaseAvailability(): Promise<CaseOption[]>    // una fila por (tipo, modelo) activa
```

Cambios de front **que van a venir** (los hace la sesión de frontend cuando el backend exponga lo de arriba):
- Ficha: selector de **Tipo** y **Modelo**, con opciones sin stock deshabilitadas.
- Tarjeta: el botón pasa a "Elegir opciones" (no se puede agregar sin elegir tipo y modelo) salvo
  que ya vengan elegidos por `?modelo=`.
- "Elegí por modelo" deja de filtrar diseños por texto: filtra/preselecciona por disponibilidad.
- `FundaAddButton` envía la variante al carrito.

Mientras tanto, `/fundas` muestra 12 fundas **de ejemplo** (no comprables) cuando la categoría
`fundas` no existe o está vacía.

## 7. Respuestas de la dueña (14/12/2026) — DECISIONES

| # | Tema | Decisión |
|---|---|---|
| 1 | Tipos | **Solo MATE y BRILLOSA.** |
| 2 | Modelos y stock inicial | Ver tabla de abajo. Cada modelo tiene **2 mate** y el resto brillosa (✅ confirmado: "tengo 10 fundas, 2 son mate, 8 brillosas"). |
| 3 | Precio | **Un único precio** "por el momento", para todas las fundas **sublimadas**. Las no sublimadas funcionan distinto (ver "Segunda ronda"). |
| 4 | Cuándo se descuenta | **Al pagar** (opción A): el descuento ocurre cuando Mercado Pago aprueba, como hoy en el webhook. **No hay reserva.** Si dos pagan la última a la vez, se le avisa a uno (hay que prever ese caso: reembolso/aviso). |
| 5 | Qué mostrar | **Cantidad exacta** ("quedan 3") por (tipo, modelo). |
| 6 | Cancelación / arrepentimiento | El cliente puede cancelar **solo si el pedido todavía no fue confirmado/despachado** (aplica a envío y a retiro en el local). Si ya fue despachado, no. **Fundas falladas: se resuelve por WhatsApp, no por la app.** |
| 7 | Avisos | **No** quiere avisos por stock bajo: quiere ver el stock **en el panel**. Sí quiere **mail cuando se gestiona una venta** (ya existe el mail de pedido pagado). |
| 8 | Ocultar diseños | **Sí**: poder pausar/ocultar un diseño sin borrarlo. |
| 9 | Excepciones | **Ninguna**: todos los diseños sirven para todos los modelos y tipos. |
| 10 | Plazos | Sublimadas: **hasta 48 hs** (puede ser antes; si se adelanta, se avisa). |
| 11 | Fotos | Mostrar **mockups realistas sobre celulares** (como la referencia), y en el caso del **mate, mostrar cómo queda el acabado de cada diseño**. ⇒ cada diseño necesita imagen **brillosa y mate** (o dos mockups). |
| 12 | Cantidad por pedido | **Sin máximo**, mientras haya stock y se pague. |

### Stock inicial informado por la dueña

| Modelo | Total | Mate | Brillosa (si "2 mate por modelo") |
|---|---|---|---|
| iPhone 17 Pro Max | 10 | 2 | 8 |
| iPhone 17 Pro | 10 | 2 | 8 |
| iPhone 17 | 5 | 2 | 3 |
| iPhone 16 | 10 | 2 | 8 |
| iPhone 16 Pro | 5 | 2 | 3 |
| iPhone 15 Pro | 5 | 2 | 3 |
| iPhone 13 | 6 | 2 | 4 |

Total: 51 fundas (14 mate, 37 brillosa). Interpretación confirmada. Por ahora son **solo estos 7
modelos** (más adelante pueden sumarse: la tabla de modelos debe ser editable desde el panel).
**Aún no se cargó nada en la base** (requiere OK del usuario y que el backend cree las tablas).

### Consecuencias para el backend

- **Sin reserva:** se simplifica (no hace falta `CaseStock.reserved`). Pero el descuento debe ser
  **atómico** (`UPDATE ... SET quantity = quantity - n WHERE quantity >= n`) y el webhook debe
  manejar "aprobó el pago pero ya no queda stock": marcar el pedido para revisión manual y avisar
  a la dueña, sin dejar el stock en negativo.
- **Cancelación:** solo en estados previos a "confirmado/despachado" del Kanban de pedidos. Si se
  cancela un pedido ya **pagado**, decidir si repone el stock (⚠ pendiente: se asume que sí).
  Fundas falladas: ajuste manual en el panel (`ADJUSTMENT` con nota), sin flujo en la app.
- **Panel:** pantalla "Stock de fundas" con la grilla modelo × tipo y cantidades visibles (reemplaza
  las alertas). Sin umbrales ni mails de stock bajo.
- **Diseños:** campo para ocultar/pausar (en `Product` ya existe `status`/`isActive`? verificar; si
  no, un booleano `hidden`/`active`).
- **Imágenes:** cada diseño con foto brillosa y foto mate (mockup realista de celular).
- **Frontend:** el tope de cantidad por línea es el stock de (tipo, modelo) menos lo ya
  agregado en otras líneas con el mismo (tipo, modelo); sin máximo por pedido más allá del stock.

## 7.b Segunda ronda de respuestas (18/12/2026) — DECISIONES

1. **2 mate por modelo, resto brillosa:** confirmado (tabla de arriba).
2. **Hay dos clases de producto con stock distinto:**
   - **Sublimadas** (las hace la dueña con su máquina): el diseño es infinito y consume una funda
     lisa de (tipo, modelo). Todo lo descripto en las secciones 1-6.
   - **No sublimadas** (se compran ya hechas): **no las produce la dueña**; cada una es **única por
     modelo y diseño** y el stock se descuenta **por unidad de ese diseño+modelo**, sin tocar el
     stock de fundas lisas. Su precio/stock se maneja aparte (funciona como un `Product` normal con
     `quantity` por variante/modelo).
3. **Plazo sublimadas:** hasta **48 hs**, puede ser antes.
4. **Entrega:** por ahora **solo retiro en el local**. Al terminar la compra debe aparecer un
   **botón que lleve a WhatsApp para coordinar "moto envío"** y que el botón diga eso.
   ⚠ Esa pantalla de "compra terminada" es parte del **checkout (compartido)**: la sesión de
   fundas no la toca; lo implementa quien tenga el checkout. Texto sugerido del botón:
   "Coordinar moto envío por WhatsApp". Hace falta el número de WhatsApp del local.
5. **Modelos:** solo los 7 en stock hoy; puede haber más después (tabla editable).
6. **Cancelación de un pedido ya pagado cuya funda ya fue sublimada = EXCEPCIÓN.** Esa funda ya
   tiene el diseño aplicado, así que **no vuelve al stock de lisas**: pasa a ser una **funda lista
   única de ese (diseño, tipo, modelo)**, que se comporta como las no sublimadas (cuenta solo en
   ese diseño+modelo). Normalmente es **0**; solo ocurre en casos excepcionales.
   Regla pedida: **stock disponible de un diseño sublimado en (tipo, modelo) = stock de fundas
   lisas de (tipo, modelo) + unidades de excepción de ese diseño en (tipo, modelo).**

### Modelo ajustado (propuesta, NO aplicada)

Se agrega una tabla de **fundas ya hechas** que sirve a la vez para las **no sublimadas** y para
las **excepciones**:

```prisma
// Fundas con diseño YA aplicado (compradas hechas, o sublimadas que quedaron por cancelación).
// Stock propio, por diseño + tipo + modelo. NO consume CaseStock.
model ReadyCaseStock {
  id        String     @id @default(cuid())
  productId String     // el diseño
  finish    CaseFinish?  // null si no aplica a las no sublimadas
  modelId   String
  quantity  Int        @default(0)
  source    String     // "PURCHASED" (no sublimada) | "EXCEPTION" (cancelación)
  @@unique([productId, finish, modelId, source])
}
```

- **Disponible (sublimado)** = `CaseStock(tipo, modelo).quantity` + `ReadyCaseStock(diseño, tipo,
  modelo, EXCEPTION).quantity`.
- **Al vender:** consumir primero las unidades de excepción (ya están hechas) y después las lisas.
  Guardar en `OrderItem` de cuál se consumió, para poder revertir bien.
- **Al cancelar un pedido pagado** (solo antes de "confirmado/despachado"): el admin elige
  "devolver a lisas" (si la funda todavía no se sublimó) o "queda como excepción" (si ya se
  sublimó). Siempre con `CaseStockMovement` / registro de auditoría.
- **No sublimadas:** cada una es un producto/variante con su propio stock y **su propio precio**
  (⚠ la dueña aún no dijo el precio ni si tienen tipo mate/brillosa).

### Cierre de pendientes (18/12/2026)

1. **Precio:** **a definir** (no hay valor todavía). El precio de las sublimadas sale de un único
   valor configurable; no hardcodearlo.
2. **No sublimadas:** **no tienen tipo mate/brillosa** (eso solo aplica a las sublimadas) ⇒
   `ReadyCaseStock.finish` es `null` para `source = "PURCHASED"`. Las **carga el administrador
   desde el panel** y **se ven como los demás productos**.
3. **WhatsApp del local para el botón de moto envío:** **+54 11 7096-7708**
   (formato `wa.me`: `https://wa.me/5491170967708`, ⚠ verificar el prefijo `549` al implementarlo).
   Debe ir en `src/config` (no hardcodeado en componentes).
4. **Cancelar un pedido ya pagado: se reembolsa** (hoy el reembolso es manual en Mercado Pago;
   automatizarlo queda fuera del alcance de fundas).
5. **Excepciones:** al vender se **usa primero la funda ya hecha**, y hay que **avisarle al
   vendedor/a que hay una ya hecha** (en el mail de pedido y en la tarjeta del Kanban de
   `/admin/pedidos`: "usar funda ya hecha de este diseño"), para que no sublime una nueva.

---

### Preguntas originales (para referencia)

Ver el PDF `para-la-duena.pdf` (misma lista en lenguaje simple). Resumen:
1. ¿Solo MATE y BRILLOSA, o habrá más tipos?
2. Lista exacta de modelos de iPhone (¿quién agrega los nuevos?).
3. **Precio:** ¿igual para todo, o varía por tipo / modelo / diseño?
4. **Cuándo se descuenta:** al pagar (simple, hay riesgo de sobreventa) o al empezar el pago con
   reserva temporal (recomendado).
5. ¿Mostrar cantidad exacta ("quedan 3") o solo Disponible / Últimas unidades / Sin stock?
6. Ajustes de stock (fundas falladas, errores de carga) y si una devolución repone la funda.
7. Aviso por mail cuando una combinación baja de cierto umbral.
8. Pausar/ocultar un diseño sin borrarlo.
9. ¿Hay diseños que no sirvan para algún modelo (excepciones)?
10. ¿Se fabrica a pedido después de pagar? ¿mostrar plazo de entrega/retiro?
11. ¿Misma foto para mate y brillosa o fotos por acabado?
12. ¿Límite de unidades por pedido?

## 8. Qué NO hacer sin consultar

- Cambiar `prisma/schema.prisma`, migrar, o escribir en la base real (Supabase).
- Cambiar `cart-store.ts` / checkout / webhook de forma que afecte a los productos usados del
  storefront principal: los cambios tienen que ser **retrocompatibles** (la variante es opcional).
- Tocar `/admin` fuera de lo necesario para el stock de fundas.

## 9. Lo implementado y lo que falta (18/12/2026)

**Hecho:**
- Tablas separadas con prefijo `mc_` (sin relaciones con `User`/`Product`/`Order`): `mc_model`,
  `mc_stock`, `mc_stock_movement`, `mc_design`, `mc_ready_stock`, `mc_order_line`. Modelos Prisma
  `MoodCase*` agregados al final de `schema.prisma` (no se modificó nada existente).
- Migración con CHECK (`quantity >= 0`), RLS activado y el **stock inicial** (7 modelos, 14 mate +
  37 brillosa) con su historial.
- `src/lib/fundas/stock.ts`: `getStockGrid`, `getDesignAvailability`, `consumeStockForOrder`
  (atómico, primero "ya hechas"), `releaseStockForOrder` (a lisas o excepción, idempotente),
  `addStockBatch`, `adjustStock`, `InsufficientStockError`.
- `fundasConfig`: `price = 35000`, WhatsApp `5491170967708`, plazo 48 hs.
- Probado en una Postgres local: compartir stock entre diseños, dos pagos simultáneos por las
  últimas unidades (uno gana), excepciones, idempotencia, lotes y ajustes.

**Falta (piezas COMPARTIDAS, requieren decisión):**
1. **Aplicar la migración en Supabase** (SQL Editor) y luego `npx prisma migrate resolve --applied 20261220120000_mood_case_stock`.
2. **Carrito/checkout/webhook:** el carrito identifica líneas por `productId` y `OrderItem.productId`
   tiene FK a `Product`, pero los diseños viven en `mc_design`. Opciones: (a) crear un `Product`
   "espejo" por diseño, o (b) agregar líneas de pedido propias. El webhook llamaría a
   `consumeStockForOrder` dentro de su transacción al aprobarse el pago.
3. **Panel admin:** pantalla "Stock de fundas" (grilla, "Compré +N", ajustes, historial), ABM de
   diseños (ocultar/pausar) y el aviso "usar funda ya hecha" en el Kanban y el mail.
4. **Botón de WhatsApp** en la pantalla de compra terminada.
5. **Frontend `/fundas`:** pasar de `Product` a `mc_design` + selectores de tipo y modelo.

## 10. Conexión con carrito / checkout / webhook (21/12/2026)

**Migración 2:** `prisma/migrations/20261221120000_mood_case_connect_orders/migration.sql` (solo agrega a
tablas `mc_*`; no modifica `Product` ni `Order`). Agrega `mc_design.productId` (FK única a `Product`, el
producto "espejo"), `mc_order_line.orderId` (FK a `Order`, `ON DELETE CASCADE`), `consumedAt` y `stockShortage`.

**Cómo funciona ahora:**
1. Cada diseño tiene un `Product` espejo (`isUsed = false`, `quantity = null`). El carrito y los pedidos
   compartidos lo usan como cualquier producto.
2. **Carrito:** `CartItem.variant?` (tipo + modelo). `lineKey(item)` identifica la línea (== `productId`
   para los productos sin variante, así que la otra tienda no cambia).
3. **Checkout (`createOrder`):** si el producto es un diseño, exige `variant`, toma el precio de
   `fundasConfig.price` (nunca del navegador), valida el stock sumando todas las líneas que comparten
   (tipo, modelo) y guarda `mc_order_line` **sin descontar**.
4. **Webhook (pago aprobado):** `consumeStockForOrder(tx, orderId, { onShortage: "flag" })` descuenta de
   forma atómica (primero las ya hechas). Si no alcanza, el pedido queda **pagado** y la línea marcada
   `stockShortage = true` + `console.error` (hay que resolver a mano / reembolsar). Es idempotente.
5. **Pago rechazado / pedido pendiente borrado:** no hay nada que revertir (nunca se descontó); el
   `CASCADE` borra las líneas.
6. **Cancelar un pedido pagado:** `releaseStockForOrder(tx, orderId, modes)` — a lisas o como excepción.
   ⚠ **Todavía no hay botón/acción de admin que la llame.**

**Pendiente:**
- Ficha `/fundas` con selector de tipo/modelo y alta de diseños (crea `MoodCaseDesign` + `Product` espejo).
- Admin: grilla de stock, ABM de diseños, ver `stockShortage`, aviso "usar funda ya hecha", cancelar con reembolso.
- Botón de WhatsApp en la pantalla de compra terminada; `/pedido/[id]` y el mail podrían mostrar tipo/modelo
  (hoy aparecen en el nombre de la línea de Mercado Pago, pero `OrderItem` no los guarda).
- Los `Product` espejo aparecen en la categoría "fundas" de la tienda principal (decidir si se ocultan allí).

## 11. Todo implementado (21/12/2026) — qué hay y dónde

**Tienda `/fundas`** (lee `mc_*`; si no hay diseños muestra los de ejemplo):
- Ficha con selector de **Tipo** (brillosa/mate, cambia las fotos) y **Modelo**; muestra "Quedan N" de esa
  combinación (compartido entre diseños); agrega al carrito con la variante. `src/components/fundas/funda-pdp.tsx`.
- Tarjeta: "Elegir opciones" (hace falta elegir tipo y modelo); hover muestra el acabado mate.
- Catálogo/home/header: modelos desde la base; `?modelo=` deja el modelo preelegido y avisa el stock.

**Panel `/admin/fundas`** (sidebar "Fundas (Mood Case)"):
- Grilla modelo × tipo, **"Compré fundas (+N)"**, **corregir stock (±, con motivo)**, **agregar modelo nuevo**,
  ocultar modelos, fundas ya hechas (excepciones), pedidos pagados sin stock, historial de movimientos.
- `/admin/fundas/disenos`: alta/edición de diseños (fotos brillosa + mate), ocultar/mostrar, borrar (solo
  si nunca se vendió). Crea/sincroniza el producto espejo.

**Pedidos:** el Kanban y el detalle muestran diseño + tipo + modelo, el aviso **"♻ Usar funda YA HECHA"** y
**"⛔ Pagado sin stock"**. Detalle: **cancelar pedido de fundas** (solo si no se envió) eligiendo por funda
"vuelve a lisas" o "queda ya hecha"; el reembolso se hace a mano en Mercado Pago.
**Cliente:** `/pedido/[id]` y el mail muestran tipo y modelo; botón **"Coordinar moto envío por WhatsApp"**
(`fundasConfig.whatsapp`) + plazo de 48 hs.

**Tienda principal:** la categoría interna `mood-case-interno` y los productos espejo no se muestran
(`getCategories`, `getProductsByCategory`, `getProductBySlug`, admin de productos y su buscador).

**Probado** (base local descartable): stock compartido, pagos simultáneos por la última, excepciones,
cancelaciones, borrado en cascada, alta/edición/borrado de diseños, helpers de pedido; en el navegador: ficha,
cambio de tipo/modelo y fotos, tope de cantidad, líneas separadas en el carrito y catálogo por modelo.
**No probado de punta a punta:** el pago real con Mercado Pago y las pantallas de admin (requieren login de
Clerk, que bloquea la automatización con un CAPTCHA) — están verificadas con tipos, lint y build.

**Falta:** cargar los diseños reales (fotos), definir el aviso por mail al vendedor (hoy el mail de pedido
solo va al cliente) y, si se quiere, reembolsar por API.
