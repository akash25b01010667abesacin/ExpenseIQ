// =============================================================================
// ExpenseIQ — Power Query (M) Data Ingestion Scripts for Power BI Desktop
// =============================================================================
// Create two Power Query Parameters in Power BI Desktop (Manage Parameters):
//   1. pDataFolder   (Text): e.g. "C:\Projects\ExpenseIQ\powerbi\data"
//   2. pOracleServer (Text): e.g. "localhost:1521/ORCLPDB1" (only if loading Oracle)
// =============================================================================

// -----------------------------------------------------------------------------
// 1. DimDate (from powerbi/data/dim_date.csv)
// -----------------------------------------------------------------------------
let
    Source = Csv.Document(
        File.Contents(pDataFolder & "\dim_date.csv"),
        [Delimiter=",", Columns=12, Encoding=65001, QuoteStyle=QuoteStyle.Csv]
    ),
    PromotedHeaders = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(PromotedHeaders, {
        {"Date", type date},
        {"Year", Int64.Type},
        {"Quarter", type text},
        {"QuarterNumber", Int64.Type},
        {"MonthNumber", Int64.Type},
        {"MonthName", type text},
        {"MonthFull", type text},
        {"YearMonth", type text},
        {"YearMonthSort", Int64.Type},
        {"Day", Int64.Type},
        {"DayOfWeek", type text},
        {"IsWeekend", type text}
    })
in
    Typed

// -----------------------------------------------------------------------------
// 2. DimCategory (CSV or Oracle CATEGORIES)
// -----------------------------------------------------------------------------
let
    Source = Csv.Document(
        File.Contents(pDataFolder & "\dim_category.csv"),
        [Delimiter=",", Columns=4, Encoding=65001, QuoteStyle=QuoteStyle.Csv]
    ),
    PromotedHeaders = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(PromotedHeaders, {
        {"category_id", Int64.Type},
        {"category_name", type text},
        {"category_type", type text},
        {"description", type text}
    })
in
    Typed

// -----------------------------------------------------------------------------
// 3. FactTransactions (CSV powerbi/data/fact_transactions.csv)
// -----------------------------------------------------------------------------
let
    Source = Csv.Document(
        File.Contents(pDataFolder & "\fact_transactions.csv"),
        [Delimiter=",", Columns=13, Encoding=65001, QuoteStyle=QuoteStyle.Csv]
    ),
    PromotedHeaders = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(PromotedHeaders, {
        {"transaction_id", type text},
        {"user_id", Int64.Type},
        {"transaction_date", type date},
        {"description", type text},
        {"amount", Currency.Type},
        {"transaction_type", type text},
        {"category", type text},
        {"category_id", Int64.Type},
        {"payment_method", type text},
        {"merchant_name", type text},
        {"refund_reference", type text},
        {"notes", type text},
        {"amount_bucket", type text}
    })
in
    Typed

// -----------------------------------------------------------------------------
// 4. FactMonthlyBudget (CSV powerbi/data/fact_monthly_budget.csv)
// -----------------------------------------------------------------------------
let
    Source = Csv.Document(
        File.Contents(pDataFolder & "\fact_monthly_budget.csv"),
        [Delimiter=",", Columns=8, Encoding=65001, QuoteStyle=QuoteStyle.Csv]
    ),
    PromotedHeaders = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(PromotedHeaders, {
        {"budget_id", Int64.Type},
        {"user_id", Int64.Type},
        {"category_id", Int64.Type},
        {"category", type text},
        {"budget_month", Int64.Type},
        {"budget_year", Int64.Type},
        {"budget_start_date", type date},
        {"budget_amount", Currency.Type}
    })
in
    Typed

// -----------------------------------------------------------------------------
// 5. FactBudgetAlerts (CSV powerbi/data/fact_budget_alerts.csv)
// -----------------------------------------------------------------------------
let
    Source = Csv.Document(
        File.Contents(pDataFolder & "\fact_budget_alerts.csv"),
        [Delimiter=",", Columns=12, Encoding=65001, QuoteStyle=QuoteStyle.Csv]
    ),
    PromotedHeaders = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(PromotedHeaders, {
        {"alert_id", Int64.Type},
        {"user_id", Int64.Type},
        {"category_id", Int64.Type},
        {"category_name", type text},
        {"budget_month", Int64.Type},
        {"budget_year", Int64.Type},
        {"budget_start_date", type date},
        {"budget_amount", Currency.Type},
        {"actual_amount", Currency.Type},
        {"exceeded_amount", Currency.Type},
        {"alert_message", type text},
        {"alert_status", type text}
    })
in
    Typed

// -----------------------------------------------------------------------------
// OPTIONAL ORACLE DATABASE CONNECTOR (Replace CSV queries above when live)
// -----------------------------------------------------------------------------
// FactTransactions_Oracle:
let
    OracleSource = Oracle.Database(pOracleServer, [HierarchicalNavigation=true]),
    Schema = OracleSource{[Schema="EXPENSEIQ"]}[Data],
    TxTable = Schema{[Name="TRANSACTIONS"]}[Data],
    Typed = Table.TransformColumnTypes(TxTable, {
        {"TRANSACTION_DATE", type date},
        {"AMOUNT", Currency.Type}
    }),
    Renamed = Table.RenameColumns(Typed, {
        {"TRANSACTION_ID", "transaction_id"},
        {"USER_ID", "user_id"},
        {"CATEGORY_ID", "category_id"},
        {"TRANSACTION_DATE", "transaction_date"},
        {"DESCRIPTION", "description"},
        {"AMOUNT", "amount"},
        {"TRANSACTION_TYPE", "transaction_type"},
        {"PAYMENT_METHOD", "payment_method"},
        {"MERCHANT_NAME", "merchant_name"},
        {"REFUND_REFERENCE", "refund_reference"},
        {"NOTES", "notes"}
    }),
    WithBucket = Table.AddColumn(Renamed, "amount_bucket", each
        if [transaction_type] <> "Expense" then [transaction_type]
        else if [amount] <= 500 then "₹0 – ₹500"
        else if [amount] <= 1500 then "₹501 – ₹1,500"
        else if [amount] <= 3000 then "₹1,501 – ₹3,000"
        else "₹3,000+",
        type text
    )
in
    WithBucket

// FactMonthlyBudget_Oracle:
let
    OracleSource = Oracle.Database(pOracleServer, [HierarchicalNavigation=true]),
    Schema = OracleSource{[Schema="EXPENSEIQ"]}[Data],
    BudgetTable = Schema{[Name="MONTHLY_BUDGET"]}[Data],
    Renamed = Table.RenameColumns(BudgetTable, {
        {"BUDGET_ID", "budget_id"},
        {"USER_ID", "user_id"},
        {"CATEGORY_ID", "category_id"},
        {"BUDGET_MONTH", "budget_month"},
        {"BUDGET_YEAR", "budget_year"},
        {"BUDGET_AMOUNT", "budget_amount"}
    }),
    WithStartDate = Table.AddColumn(
        Renamed,
        "budget_start_date",
        each #date([budget_year], [budget_month], 1),
        type date
    )
in
    WithStartDate
