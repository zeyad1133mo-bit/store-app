# Lumen Store — System Diagrams

Diagrams derived from `Lumen_Store_System_Analysis.pdf` and the current codebase.

## 1. System Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser UI"]
        C[index.html / app.js<br/>Catalogue + Cart]
        A[admin.html / admin.js<br/>Admin Panel]
        APIJS[api.js<br/>Fetch wrapper]
        CARTJS[cart.js<br/>localStorage cart state]
        C --> APIJS
        A --> APIJS
        C --> CARTJS
    end

    subgraph Server["Express Backend (Node.js)"]
        SRV[server.js<br/>CORS, JSON, static, error middleware]
        PR[routes/products.js]
        SUR[routes/suppliers.js]
        SAR[routes/sales.js]
        U[utils.js<br/>HttpError, validation, asyncHandler]
        SRV --> PR
        SRV --> SUR
        SRV --> SAR
        PR --> U
        SUR --> U
        SAR --> U
    end

    subgraph DB["MySQL — Store DB"]
        SUP[(Suppliers)]
        PROD[(Products)]
        SALE[(Sales)]
    end

    APIJS -->|HTTP JSON /products, /suppliers, /sales| SRV
    PR -->|mysql2/promise pool| DB
    SUR -->|mysql2/promise pool| DB
    SAR -->|mysql2/promise pool + transactions| DB
```

## 2. Use Case Diagram

```mermaid
flowchart LR
    Customer([Customer])
    Admin([Store Admin])

    subgraph LS["Lumen Store System"]
        UC1((Browse catalogue))
        UC2((Search / filter products))
        UC3((View product details))
        UC4((Manage cart))
        UC5((Checkout))
        UC6((View products / suppliers / sales))
        UC7((Add / delete products))
        UC8((Add / delete suppliers))
        UC9((Record a sale))
        UC10((Refresh data))
    end

    Customer --> UC1
    Customer --> UC2
    Customer --> UC3
    Customer --> UC4
    Customer --> UC5

    Admin --> UC6
    Admin --> UC7
    Admin --> UC8
    Admin --> UC9
    Admin --> UC10
```

## 3. Class / Domain Diagram

```mermaid
classDiagram
    direction LR

    class Supplier {
        +int SupplierID PK
        +string SupplierName
        +string ContactNumber
    }

    class Product {
        +int ProductID PK
        +string ProductName
        +int StockQuantity
        +decimal Price
        +int SupplierID FK
        +string Category
        +string ImageURL
    }

    class Sale {
        +int SaleID PK
        +int ProductID FK
        +int QuantitySold
        +date SaleDate
        +decimal TotalAmount
    }

    class Cart {
        +string storageKey
        +load() CartLine[]
        +save(lines)
        +items() CartLine[]
        +count() int
        +quantityOf(productId) int
        +add(productId, quantity)
        +setQuantity(productId, quantity)
        +remove(productId)
        +clear()
    }

    class CartLine {
        +int ProductID
        +int Quantity
    }

    class APIServer {
        +Express routes
        +MySQL connection pool
        +getProducts()
        +createSale()
        +checkout(items)
        +validation/utils
    }

    Supplier "1" --> "0..*" Product : supplies
    Product "1" --> "0..*" Sale : sold in
    Cart "1" --> "0..*" CartLine : contains
    Cart ..> APIServer : checkout / fetch prices-stock
    APIServer ..> Product : reads/updates
    APIServer ..> Sale : inserts
    APIServer ..> Supplier : reads/writes
```

## 4. Sequence Diagram — Customer Checkout

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant UI as Catalogue UI (app.js)
    participant Cart as Cart (cart.js/localStorage)
    participant API as Express API (/sales/checkout)
    participant DB as MySQL

    Customer->>UI: Browse products / select item
    UI->>Cart: add(ProductID, Quantity)
    Cart-->>UI: cart updated locally

    Customer->>UI: Click Checkout
    UI->>Cart: items()
    Cart-->>UI: [{ProductID, QuantitySold}, ...]
    UI->>API: POST /sales/checkout {items}

    API->>API: Validate items, merge duplicate lines, validate SaleDate
    API->>DB: BEGIN TRANSACTION

    loop For each product line
        API->>DB: SELECT Price, StockQuantity, ProductName FROM Products WHERE ProductID=? FOR UPDATE
        DB-->>API: Locked product row
        alt Product missing
            API->>DB: ROLLBACK
            API-->>UI: 404 Product not found
        else Insufficient stock
            API->>DB: ROLLBACK
            API-->>UI: 400 Not enough stock
        else Stock OK
            API->>DB: INSERT INTO Sales (ProductID, QuantitySold, SaleDate, TotalAmount)
            API->>DB: UPDATE Products SET StockQuantity = StockQuantity - ?
        end
    end

    API->>DB: COMMIT
    DB-->>API: Transaction committed
    API-->>UI: 201 {message, OrderTotal, Lines}
    UI->>Cart: clear()
    UI-->>Customer: Show confirmation
```

## 5. Context Diagram

```mermaid
flowchart LR
    Customer([Customer])
    Admin([Store Admin])

    LS[["Lumen Store System<br/>Catalogue + Cart + Admin<br/>Express API + MySQL"]]

    MySQL[(MySQL Database<br/>Suppliers / Products / Sales)]
    BrowserStore[(Browser localStorage<br/>Cart ProductIDs + Quantities)]

    Customer -->|Browse, search, view details,<br/>manage cart, checkout| LS
    LS -->|Catalogue, cart state,<br/>order confirmation| Customer

    Admin -->|Manage products/suppliers,<br/>record sale, refresh/view data| LS
    LS -->|Products, suppliers, sales lists,<br/>operation results| Admin

    LS <-->|Read/write persistent data| MySQL
    LS <-->|Save/load cart lines| BrowserStore
```

## 6. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    SUPPLIERS ||--o{ PRODUCTS : "supplies"
    PRODUCTS ||--o{ SALES : "has"

    SUPPLIERS {
        int SupplierID PK "AUTO_INCREMENT"
        varchar SupplierName "NOT NULL, max 100"
        varchar ContactNumber "nullable, max 15"
    }

    PRODUCTS {
        int ProductID PK "AUTO_INCREMENT"
        varchar ProductName "NOT NULL, max 100"
        int StockQuantity "NOT NULL"
        decimal Price "NOT NULL, (10,2)"
        int SupplierID FK "nullable"
        varchar Category "nullable, max 50"
        varchar ImageURL "nullable, max 255"
    }

    SALES {
        int SaleID PK "AUTO_INCREMENT"
        int ProductID FK "nullable"
        int QuantitySold "NOT NULL"
        date SaleDate "NOT NULL"
        decimal TotalAmount "nullable, (10,2)"
    }
```

## 7. Database Summary

| Table | Main attributes | Relationship |
|---|---|---|
| `Suppliers` | `SupplierID` (PK), `SupplierName`, `ContactNumber` | One supplier can be linked to many products. |
| `Products` | `ProductID` (PK), `ProductName`, `StockQuantity`, `Price`, `SupplierID` (FK), `Category`, `ImageURL` | Each product may reference one supplier; a product can appear in many sales. |
| `Sales` | `SaleID` (PK), `ProductID` (FK), `QuantitySold`, `SaleDate`, `TotalAmount` | Each sale record references one product. |

## Notes / Scope

- **Source of truth**: MySQL for products/suppliers/sales; browser `localStorage` only for cart line IDs/quantities.
- **Transactional integrity**: single sale and checkout use DB transactions with `SELECT ... FOR UPDATE` row locking.
- **Validation**: shared helpers in `utils.js`; central error middleware in `server.js`.
- **Out of scope** (not implemented in supplied code): customer accounts/authentication, payment gateway integration, delivery management.
