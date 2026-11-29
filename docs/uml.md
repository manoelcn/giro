# Diagrama de classes UML — Giro

Gerado a partir do código da branch `feat/accounts-auth`. Cada classe abaixo existe no código, no arquivo indicado.

## Convenções

| Marcação | Significado |
| --- | --- |
| `«abstract»` | classe abstrata (`ABC` com `@abstractmethod`) |
| `«enumeration»` | `StrEnum` ou `TextChoices` |
| `«value object»` | `@dataclass(frozen=True)` |
| `«Django model»` | classe de domínio que herda de `models.Model` (fleet e customers não têm `domain/` em Python puro) |
| `-atributo` | atributo privado, exposto só por `@property` de leitura |
| `<\|--` | herança |
| `*--` | composição (o filho não existe sem o pai) |
| `o--` | agregação |
| `-->` | associação, rotulada com o campo que a implementa |
| `..>` | dependência (usa ou cria) |

Entre módulos **não há ForeignKey**: as associações são feitas por identificadores (`customer_id`, `vehicle_id`, `branch_id`, `rental_id`...), como define a arquitetura do projeto. Dentro de um mesmo módulo, fleet e customers usam ForeignKey, e rentals usa `OneToOneField` na persistência.

## 1. Visão geral entre módulos

```mermaid
classDiagram
    direction LR

    namespace rentals {
        class Reservation
        class Rental
    }
    namespace fleet {
        class Branch
        class Vehicle
        class Inspection
        class Maintenance
    }
    namespace customers {
        class Customer
        class DriverLicense
        class Insurance
    }
    namespace accounts {
        class Employee
        class EmployeeRole
    }
    namespace finance {
        class Debt
        class Deposit
        class Payment
    }

    Rental "0..1" --> "1" Reservation : reservation_id
    Reservation "*" --> "1" Customer : customer_id
    Reservation "*" --> "1" Vehicle : vehicle_id
    Reservation "*" --> "1" Branch : pickup_branch_id
    Reservation "*" --> "1" Branch : return_branch_id
    Reservation "*" --> "0..1" Insurance : insurance_id

    Vehicle "*" --> "1" Branch : branch FK
    Vehicle "1" *-- "*" Maintenance : vehicle FK
    Inspection "0..2" --> "1" Rental : rental_id, uma EXIT e uma ENTRY

    Customer "1" *-- "*" DriverLicense : customer FK, CASCADE

    Employee "*" --> "1" Branch : branch_id
    Employee "1" o-- "1" EmployeeRole : role

    Debt "*" --> "1" Rental : rental_id
    Debt "*" --> "1" Customer : customer_id
    Debt "*" --> "0..1" Branch : branch_id
    Deposit "0..1" --> "1" Rental : rental_id único
    Payment "*" --> "1" Rental : rental_id
    Payment "*" --> "0..1" Branch : branch_id
```

## 2. rentals

Domínio puro em `rentals/domain/`. As classes de persistência `Reservation` e `Rental` em `rentals/persistence/models.py` guardam os mesmos estados e os valores congelados da cotação; os services montam o objeto de domínio a partir delas para validar cada transição.

```mermaid
classDiagram
    class ReservationStatus {
        <<enumeration>>
        CONFIRMED
        CANCELED
        FULFILLED
    }
    class RentalStatus {
        <<enumeration>>
        RESERVED
        PICKED_UP
        OVERDUE
        RETURNED
        COMPLETED
        CANCELED
    }
    class Reservation {
        +customer_id: int
        +vehicle_id: int
        +starts_at: datetime
        +expected_return_at: datetime
        +status: ReservationStatus
        +transition_to(new_status) None
    }
    class Rental {
        +reservation_id: int
        +status: RentalStatus
        +transition_to(new_status) None
    }

    Reservation --> "1" ReservationStatus : status
    Rental --> "1" RentalStatus : status
    Rental "0..1" --> "1" Reservation : reservation_id
```

Transições permitidas (`transition_to` lança `InvalidStateTransitionException` nas demais):

- `Reservation`: CONFIRMED → CANCELED ou FULFILLED.
- `Rental`: RESERVED → PICKED_UP ou CANCELED; PICKED_UP → OVERDUE ou RETURNED; OVERDUE → RETURNED; RETURNED → COMPLETED.

## 3. fleet

Classes em `fleet/models.py`.

```mermaid
classDiagram
    class VehicleStatus {
        <<enumeration>>
        AVAILABLE
        RESERVED
        RENTED
        MAINTENANCE
    }
    class InspectionType {
        <<enumeration>>
        EXIT
        ENTRY
    }
    class RentalTerms {
        <<value object>>
        +daily_rate: Decimal
        +minimum_deposit: Decimal
        +required_license_category: str
        +minimum_age: int
        +status: str
    }
    class Branch {
        <<Django model>>
        +name: str
        +address: str
        +city: str
        +state: str
    }
    class Vehicle {
        <<Django model>>
        +plate: str
        +model: str
        +year: int
        +mileage: int
        +last_maintenance_mileage: int
        +maintenance_interval_km: int
        +status: VehicleStatus
        +daily_rate: Decimal
        +deposit_amount: Decimal
        +required_license_category: str
        +minimum_driver_age: int
        +vehicle_type: str
        +get_rental_terms() RentalTerms
        +mark_reserved() None
        +mark_rented() None
        +release() None
        +send_to_maintenance(reason, mileage) Maintenance
    }
    class Car {
        <<Django model>>
        +doors: int
        +trunk_capacity_liters: int
    }
    class Motorcycle {
        <<Django model>>
        +displacement_cc: int
        +helmet_included: bool
    }
    class UtilityVehicle {
        <<Django model>>
        +load_capacity_kg: int
    }
    class Inspection {
        <<Django model>>
        +rental_id: int
        +inspection_type: InspectionType
        +mileage: int
        +damages: Decimal
        +damage_description: str
        +created_at: datetime
        +has_damage: bool
        +register(rental_id, inspection_type, km, damages, damage_description)$ Inspection
    }
    class Maintenance {
        <<Django model>>
        +reason: str
        +mileage: int
        +started_at: datetime
        +completed_at: datetime
    }

    Vehicle <|-- Car
    Vehicle <|-- Motorcycle
    Vehicle <|-- UtilityVehicle
    Vehicle "*" --> "1" Branch : branch
    Vehicle "1" *-- "*" Maintenance : vehicle
    Vehicle --> "1" VehicleStatus : status
    Vehicle ..> RentalTerms : cria
    Inspection --> "1" InspectionType : inspection_type
    Inspection ..> Vehicle : atualiza km e envia para manutenção
```

`Maintenance` tem uma restrição de unicidade: no máximo uma manutenção aberta (`completed_at` nulo) por veículo.

## 4. customers

Classes em `customers/models.py`. `QuoteBreakdown` fica em `customers/services/customers.py`.

```mermaid
classDiagram
    class Customer {
        <<Django model>>
        +full_name: str
        +national_id: str
        +email: str
        +phone: str
        +birth_date: date
        +status: str «ACTIVE/BLOCKED»
        +completed_rentals: int
        +age_on(reference_date) int
    }
    class DriverLicense {
        <<Django model>>
        +number: str
        +category: str «A/B/AB/C/D/E»
        +expires_on: date
        +ALLOWED_VEHICLE_CATEGORIES: dict$
        +allows(vehicle_category) bool
        +is_valid_through(reference_date) bool
    }
    class Insurance {
        <<Django model>>
        +name: str
        +daily_cost: Decimal
        +deductible: Decimal
        +coverage_limit: Decimal
        +get_real() Insurance
        +calculate_daily_cost() Decimal
        +calculate_customer_damage_cost(damage_value) Decimal
    }
    class BasicInsurance {
        <<Django model>>
        +customer_share_percent: Decimal
        +get_real() BasicInsurance
        +calculate_customer_damage_cost(damage_value) Decimal
    }
    class FullInsurance {
        <<Django model>>
        +third_party_coverage: bool
        +roadside_assistance: bool
        +get_real() FullInsurance
        +calculate_customer_damage_cost(damage_value) Decimal
    }
    class QuoteBreakdown {
        <<value object>>
        +days: int
        +daily_rate: Decimal
        +insurance_daily_cost: Decimal
        +subtotal: Decimal
        +duration_discount_percent: Decimal
        +loyalty_discount_percent: Decimal
        +discount_percent: Decimal
        +discount_amount: Decimal
        +total: Decimal
    }

    Customer "1" *-- "*" DriverLicense : licenses
    Insurance <|-- BasicInsurance
    Insurance <|-- FullInsurance
```

`Insurance.calculate_customer_damage_cost` lança `NotImplementedError`, e cada filha o sobrescreve: `BasicInsurance` cobra `customer_share_percent` da avaria; `FullInsurance` cobra no máximo a franquia.

## 5. accounts

Domínio puro em `accounts/domain/`.

```mermaid
classDiagram
    class Role {
        <<enumeration>>
        MANAGER
        ATTENDANT
    }
    class EmployeeRole {
        <<abstract>>
        +code: Role
        +label: str
        +can_operate_in_branch(own_branch_id, target_branch_id)* bool
        +branch_scope(own_branch_id)* int
        +can_manage_employees()* bool
        +can_view_billing_report()* bool
    }
    class ManagerRole {
        +code = MANAGER
        +label = Gerente
        +can_operate_in_branch(own_branch_id, target_branch_id) bool
        +branch_scope(own_branch_id) int
        +can_manage_employees() bool
        +can_view_billing_report() bool
    }
    class AttendantRole {
        +code = ATTENDANT
        +label = Atendente
        +can_operate_in_branch(own_branch_id, target_branch_id) bool
        +branch_scope(own_branch_id) int
        +can_manage_employees() bool
        +can_view_billing_report() bool
    }
    class Employee {
        -_employee_id: int
        -_user_id: int
        -_full_name: str
        -_email: str
        -_role: EmployeeRole
        -_branch_id: int
        -_is_active: bool
        +ensure_can_log_in() None
        +can_operate_in_branch(branch_id) bool
        +branch_scope() int
        +rename(full_name) None
        +change_role(role, by) None
        +transfer_to(branch_id) None
        +deactivate(by) None
        +activate() None
    }

    EmployeeRole <|-- ManagerRole
    EmployeeRole <|-- AttendantRole
    EmployeeRole --> "1" Role : code
    Employee "*" o-- "1" EmployeeRole : _role
```

- **Polimorfismo:** `Employee.can_operate_in_branch` e `branch_scope` delegam ao perfil. O gerente opera e consulta qualquer filial (`branch_scope` devolve `None`); o atendente, só a própria.
- `role_for(code)` devolve uma instância compartilhada de `ManagerRole` ou `AttendantRole`; por isso a multiplicidade é `*` funcionários para `1` perfil.
- `change_role` e `deactivate` recusam quando `by` é o próprio funcionário (`SelfManagementException`).

## 6. finance

Domínio puro em `finance/domain/`. `Payment` (recibo de dinheiro recebido) existe só como model, em `finance/models.py`; no domínio, o relatório usa o `ReceivedPayment`.

```mermaid
classDiagram
    class PaymentMethod {
        <<enumeration>>
        CASH
        CARD
        PIX
        DEPOSIT
    }
    class DebtStatus {
        <<enumeration>>
        PENDING
        PAID
    }
    class ChargeType {
        <<enumeration>>
        RENTAL_BASE
        INTER_BRANCH_RETURN
        CANCELLATION
        DAMAGE_REPAIR
    }
    class FineType {
        <<enumeration>>
        LATE
        DAMAGE
    }
    class Debt {
        <<abstract>>
        -_debt_id: int
        -_rental_id: int
        -_customer_id: int
        -_branch_id: int
        -_amount: Decimal
        -_amount_paid: Decimal
        -_created_at: datetime
        -_paid_at: datetime
        +outstanding: Decimal
        +status: DebtStatus
        +is_pending: bool
        +pay(value, at) Decimal
        +kind()* str
        +description()* str
        +is_penalty()* bool
    }
    class Charge {
        -_charge_type: ChargeType
        +kind() str
        +description() str
        +is_penalty() bool
    }
    class Fine {
        -_fine_type: FineType
        +kind() str
        +description() str
        +is_penalty() bool
    }
    class Deposit {
        -_rental_id: int
        -_amount_held: Decimal
        -_amount_applied: Decimal
        -_amount_released: Decimal
        +available: Decimal
        +is_sufficient(minimum_amount) bool
        +hold(amount) None
        +apply(amount) Decimal
        +release() Decimal
    }
    class DelinquencyPolicy {
        +is_delinquent(debts) bool
        +ensure_can_rent(debts) None
    }
    class DamageSplit {
        <<value object>>
        +from_deposit: Decimal
        +excess: Decimal
    }
    class DamageDepositPolicy {
        +split(damage_cost, available_deposit) DamageSplit
    }
    class Allocation {
        <<value object>>
        +debt: Debt
        +amount: Decimal
    }
    class PaymentAllocator {
        +allocate(amount, debts, at, allow_partial_cover) list~Allocation~
    }
    class ReceivedPayment {
        <<value object>>
        +amount: Decimal
        +method: str
        +is_deposit: bool
        +received_at: datetime
    }
    class BillingReport {
        <<value object>>
        +branch_id: int
        +start: datetime
        +end: datetime
        +revenue_total: Decimal
        +revenue_by_method: dict
        +payment_count: int
        +deposits_held_total: Decimal
    }
    class BillingCalculator {
        +build(payments, branch_id, start, end) BillingReport
    }

    Debt <|-- Charge
    Debt <|-- Fine
    Debt ..> DebtStatus : status calculado
    Charge --> "1" ChargeType
    Fine --> "1" FineType
    DelinquencyPolicy ..> Debt : regra 4
    DamageDepositPolicy ..> DamageSplit : regra 12
    PaymentAllocator ..> Allocation : cria
    Allocation "*" --> "1" Debt
    BillingCalculator ..> ReceivedPayment : soma
    BillingCalculator ..> BillingReport : cria
    ReceivedPayment ..> PaymentMethod : method
```

- **Encapsulamento:** `amount_paid` só muda por `Debt.pay()`, que aceita pagamento parcial, nunca abate além do saldo e recusa dívida já quitada (`DebtAlreadyPaidException`). `Deposit.apply()` nunca usa mais do que o disponível.
- **Polimorfismo:** saldo, inadimplência e alocação de pagamento tratam `Charge` e `Fine` como `Debt`.
- **Regra 4:** `DelinquencyPolicy.ensure_can_rent` lança `DelinquentCustomerException` se alguma dívida estiver pendente.
- **Regra 12:** `DamageDepositPolicy.split` separa a parte da avaria coberta pela caução (vira `Charge` `DAMAGE_REPAIR`, já paga com a caução) do excedente (vira `Fine` `DAMAGE`).

## 7. Exceções de negócio

Todas herdam de `GiroException` (`core/domain/exceptions.py`), que carrega `code`, `status_code` e `detail` para a resposta da API. O fleet não define exceções próprias: usa `VehicleUnavailableException`, do rentals.

```mermaid
classDiagram
    direction LR
    class GiroException {
        +code: str
        +status_code: int
        +detail: str
        +fields: dict
    }
    class Exception

    Exception <|-- GiroException

    GiroException <|-- ConflictingReservationException
    GiroException <|-- InvalidStateTransitionException
    GiroException <|-- CancellationDeadlineExceededException
    GiroException <|-- InsufficientDepositException
    GiroException <|-- PendingInspectionException
    GiroException <|-- VehicleUnavailableException
    GiroException <|-- QuoteChangedException
    GiroException <|-- CustomerIneligibleException
    GiroException <|-- DatabaseContentionException
    GiroException <|-- RentalNotFoundException
    GiroException <|-- PendingBalanceException
    GiroException <|-- IntegrationNotConfiguredException
    GiroException <|-- ReservationNotFoundException

    GiroException <|-- ExpiredLicenseException
    GiroException <|-- IncompatibleLicenseCategoryException
    GiroException <|-- MinimumAgeException
    GiroException <|-- CustomerNotFoundException
    GiroException <|-- InsuranceNotFoundException

    GiroException <|-- AccessDeniedException
    GiroException <|-- InvalidCredentialsException
    GiroException <|-- EmployeeNotFoundException
    GiroException <|-- InvalidRoleException
    GiroException <|-- SelfManagementException
    GiroException <|-- DuplicateEmployeeException

    GiroException <|-- DelinquentCustomerException
    GiroException <|-- InvalidAmountException
    GiroException <|-- InvalidPaymentMethodException
    GiroException <|-- DebtAlreadyPaidException
    GiroException <|-- OverpaymentException
    GiroException <|-- NothingToSettleException
    GiroException <|-- FineNotFoundException
    GiroException <|-- InvalidPeriodException
```

| Módulo | Exceções |
| --- | --- |
| rentals | da `ConflictingReservationException` à `ReservationNotFoundException` (13) |
| customers | `ExpiredLicenseException` à `InsuranceNotFoundException` (5) |
| accounts | `AccessDeniedException` à `DuplicateEmployeeException` (6) |
| finance | `DelinquentCustomerException` à `InvalidPeriodException` (8) |

## Divergências encontradas ao ler o código

Ficam registradas aqui para os responsáveis; nenhuma foi alterada:

1. `fleet.models.RentalTerms` tem `required_license_category`, `minimum_age` e `status`, enquanto `rentals.services.ports.RentalTerms` espera `operational: bool`. O `fleet.services.VehicleService` ainda não satisfaz o port do rentals.
2. `customers.services.CustomerService.validate_eligibility` recebe `(customer_id, required_category, minimum_age, start, end)` e lança exceções, enquanto o port do rentals chama `validate_eligibility(customer_id)` e espera um `bool`.
3. O port do rentals chama `InsuranceService.calculate_customer_damage_cost(customer_id, inspection)`, mas a implementação do customers recebe `(insurance_id, damage_value)`.
