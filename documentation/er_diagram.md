# Entity-Relationship & Star-Schema Diagram

## Oracle Relational ER Diagram

```mermaid
erDiagram
    USERS ||--o{ TRANSACTIONS : records
    USERS ||--o{ MONTHLY_BUDGET : allocates
    USERS ||--o{ BUDGET_ALERTS : receives
    CATEGORIES ||--o{ TRANSACTIONS : classifies
    CATEGORIES ||--o{ MONTHLY_BUDGET : bounds
    CATEGORIES ||--o{ BUDGET_ALERTS : triggers

    USERS {
        NUMBER user_id PK
        VARCHAR2 user_name
        VARCHAR2 email UK
        TIMESTAMP created_at
    }

    CATEGORIES {
        NUMBER category_id PK
        VARCHAR2 category_name UK
        VARCHAR2 category_type
        VARCHAR2 description
    }

    TRANSACTIONS {
        VARCHAR2 transaction_id PK
        NUMBER user_id FK
        NUMBER category_id FK
        DATE transaction_date
        VARCHAR2 description
        NUMBER amount
        VARCHAR2 transaction_type
        VARCHAR2 payment_method
        VARCHAR2 merchant_name
        VARCHAR2 refund_reference
    }

    MONTHLY_BUDGET {
        NUMBER budget_id PK
        NUMBER user_id FK
        NUMBER category_id FK
        NUMBER budget_month
        NUMBER budget_year
        NUMBER budget_amount
    }

    BUDGET_ALERTS {
        NUMBER alert_id PK
        NUMBER user_id FK
        NUMBER category_id FK
        NUMBER budget_month
        NUMBER budget_year
        NUMBER budget_amount
        NUMBER actual_amount
        VARCHAR2 alert_message
        VARCHAR2 alert_status
    }
```
