# Giro

Aplicação de locação de veículos em monólito modular: backend Django/DRF e frontend React/Vite.

## Requisitos

- Python 3.14
- Node.js 24.x e npm

## Executar localmente

Backend, a partir da raiz do repositório:

```bash
cd backend
python -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_all
.venv/bin/python manage.py runserver
```

`seed_all` executa o `seed_base` e cria os logins de demonstração (senha `giro2026` para todos):

| Usuário | Perfil | Filial |
| --- | --- | --- |
| `marina` | Gerente | Centro |
| `paulo` | Atendente | Centro |
| `rita` | Atendente | Jardins |
| `ana@example.test` | Cliente (`CUSTOMER`), perfil vinculado à Ana Silva | — |
| `admin` | Superusuário do Django, sem cadastro de funcionário (acesso à API negado) | — |

Ele também cria duas locações passadas com dados financeiros: Ana Silva fica em dia e Bruno Costa fica com multas pendentes (avaria acima da caução e atraso), o que demonstra as regras 4 e 12.

Frontend, em outro terminal:

```bash
cd frontend
npm ci
npm run dev
```

O Vite informa a URL local ao iniciar; o Django serve a API em `http://127.0.0.1:8000/`.
O endpoint de verificação de atrasos pode ser executado com o horário atual ou com um instante ISO 8601:

```bash
cd backend
.venv/bin/python manage.py verify_overdue
.venv/bin/python manage.py verify_overdue --now 2030-01-04T11:00:01Z
```

## Módulos e contratos

- `backend/core`: exceções compartilhadas, resposta de erro do DRF e helper monetário `Decimal`.
- `backend/rentals`: reservas, locações, regras de estado, serviços, consultas e API.
- `backend/fleet` e `backend/customers`: frota, vistorias, clientes, seguros e cotação (I2 e I3).
- `backend/accounts`: funcionários, perfis polimórficos (`ManagerRole`/`AttendantRole`), login JWT e permissões.
- `backend/finance`: cobranças, multas, caução, pagamentos e faturamento, com domínio em Python puro (`Debt` → `Charge`/`Fine`, `Deposit` e políticas).
- `frontend/src/shared`: infraestrutura comum da interface e cliente HTTP.
- `frontend/src/modules`: interfaces por módulo de negócio.

Os dados de demonstração são criados ou atualizados pelo comando idempotente `python manage.py seed_base`. Os catálogos somente leitura estão disponíveis em `GET /api/fleet/vehicles`, `/api/fleet/branches`, `/api/customers/customers` e `/api/customers/insurances`; eles ficam abertos em desenvolvimento para preencher selects. Os endpoints de locação continuam exigindo autenticação.

O diagrama de classes UML de todos os módulos (heranças, associações e multiplicidades) está em [docs/uml.md](docs/uml.md).

Cada módulo é responsável por seu domínio e persistência. A integração de `rentals` com os outros módulos usa contratos de serviço e identificadores, sem ForeignKeys entre apps. Regras de negócio ficam no domínio/serviços, não em views, serializers ou componentes.

## Autenticação e permissões

- `POST /api/auth/login/` (`username`, `password`) devolve `access` (8 horas) e `refresh` (1 dia); `POST /api/auth/refresh/` renova o `access`.
- `GET /api/auth/me/` devolve `user_id`, `full_name`, `role` e `branch_id`; usuário sem funcionário ativo recebe `403 ACCESS_DENIED`.
- O frontend guarda o token em `localStorage.access_token`, protege as rotas e esconde do menu o que o perfil não acessa.
- Permissões DRF em `accounts.permissions`: `IsEmployee`, `IsManager`, `IsAttendant` e `IsSameBranch`. O gerente opera em qualquer filial; o atendente, só na própria.
- **`GIRO_AUTH_BYPASS`** (variável de ambiente, padrão `1`) desliga as permissões por perfil/filial para não travar o desenvolvimento dos outros módulos. Para aplicar as regras reais: `GIRO_AUTH_BYPASS=0 .venv/bin/python manage.py runserver`. Enquanto estiver ligado, `manage.py check` mostra o aviso `accounts.W001`. O login continua obrigatório nos endpoints que exigem autenticação.

## Financeiro

| Método | Rota | Perfil |
| --- | --- | --- |
| `GET`/`POST` | `/api/finance/payments` (`rental_id`, `amount`, `method`, `is_deposit`) | Funcionário |
| `GET` | `/api/finance/rentals/<id>/statement` | Funcionário |
| `GET` | `/api/finance/fines?status=PENDING` | Funcionário |
| `POST` | `/api/finance/fines/<id>/pay` (`method`) | Funcionário |
| `GET` | `/api/finance/reports/billing?branch_id=&start=AAAA-MM-DD&end=AAAA-MM-DD` | Gerente |
| `GET`/`POST`/`PATCH`/`DELETE` | `/api/accounts/employees[/<id>]` | Gerente |

O atendente só vê e registra pagamentos e multas da própria filial. A filial de pagamentos e dívidas é copiada da filial de retirada da locação no momento da criação.

- **Regra 4**: `FinanceQuery.customer_has_pending(customer_id)` indica cobrança ou multa pendente; `ensure_customer_can_rent` lança `DelinquentCustomerException`.
- **Regra 12**: `FineService.register_damage(rental_id, customer_id, damage_cost)` abate a avaria da caução disponível e transforma só o excedente em multa `DAMAGE`. Para aplicá-la no fluxo de devolução, o `RentalService` deve chamar `register_damage` em vez de `FineService.create(..., 'DAMAGE', ...)`.
- Contratos usados pelo `rentals`: `PaymentService.register_deposit`, `is_deposit_paid`, `settle`, `create_pending_charge`, `close_deposit`; `FineService.create`; `FinanceQuery.customer_has_pending`, `balance_due`. O teste `finance/tests/test_rentals_integration.py` executa o `RentalService` real com essas implementações. Hoje `rentals/services/factories.py` ainda injeta os fakes.

## Persistência e concorrência

O projeto usa SQLite com transações `IMMEDIATE` e timeout de 20 segundos para serializar a confirmação de reservas antes da consulta de conflitos. SQLite continua permitindo apenas um escritor por vez; contenção acima do timeout é retornada como erro retryable `503 DATABASE_CONTENTION`, não como confirmação. Esse perfil é adequado à escala acadêmica deste projeto; produção ou maior concorrência requer reavaliar o banco, por exemplo migrando para PostgreSQL.

Todos os cálculos monetários são feitos em Python com `Decimal`, arredondados a centavos com `ROUND_HALF_UP`; não usar aritmética monetária em SQL/SQLite.

## Regras implementadas e dependências pendentes

O módulo `rentals` cobre criação e cancelamento de reservas, retirada, devolução, finalização, atraso após uma hora de tolerância, alertas de reserva futura e consultas de locações. A devolução usa transação atômica; a caução só é liberada após a quitação.

As implementações reais de cobranças, caução e autenticação (I4) estão prontas, mas ainda não substituem os fakes em `rentals/services/factories.py`; a troca cabe ao responsável pelo `rentals`. As operações financeiras e de frota externas também precisam respeitar o contrato transacional descrito em [rentals-api.md](specs/001-reservation-rental-lifecycle/contracts/rentals-api.md).

## Validação

```bash
cd backend
.venv/bin/python manage.py test
.venv/bin/python manage.py check
.venv/bin/python manage.py makemigrations --check --dry-run
```

```bash
cd frontend
npm run test -- --run --maxWorkers=2
npm run lint
npm run build
```

O roteiro de integração e os cenários cobertos pelos testes estão em [quickstart.md](specs/001-reservation-rental-lifecycle/quickstart.md).
