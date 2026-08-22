# Software Requirements Specification (SRS)

## 1. Introduction

### 1.1 Purpose
The purpose of this document is to define the functional and non‑functional requirements for the **Library Management System – Backend API**.  This API provides a RESTful service for managing books, members, borrowings, and library statistics.  It will be consumed by front‑end applications (web, mobile) and possibly third‑party integrations.

### 1.2 Scope
The system enables:
- CRUD operations for **Books** and **Members**.
- Business‑logic‑driven borrowing/returning of books.
- Retrieval of library statistics and popular‑books reports.
- Consistent error handling and response formatting.

### 1.3 Definitions, Acronyms, and Abbreviations
| Term | Definition |
|------|------------|
| API | Application Programming Interface |
| CRUD | Create, Read, Update, Delete |
| DTO | Data Transfer Object |
| JSON | JavaScript Object Notation |
| HTTP | HyperText Transfer Protocol |
| Mongoose | ODM library for MongoDB |
| MongoDB | NoSQL document database |
| `BORROWED` / `RETURNED` | Borrow record status |
| `SRS` | Software Requirements Specification |

### 1.4 References
- README.md (project overview)
- `src/models/*.js` – Mongoose schemas
- `src/controllers/*.js` – Business logic implementations
- `src/routes/*.js` – Express routing definitions

## 2. Overall Description

### 2.1 Product Perspective
The backend is a **stand‑alone service** built with Node.js, Express, and MongoDB. It does **not** include a UI; it only exposes HTTP endpoints under the base URL `http://localhost:5000/api`.

### 2.2 Product Functions
| Function | Description |
|----------|-------------|
| **Book Management** | Create, list (with search & pagination), retrieve, update, delete books. |
| **Member Management** | Create, list, retrieve, update, delete library members. |
| **Borrowing Management** | Issue a book, return a book, list borrow records, filter by status, list overdue records. |
| **Library Statistics** | Provide aggregated statistics (total books, members, active borrowings, most popular books). |
| **Error Handling** | Uniform JSON error responses with appropriate HTTP status codes. |

### 2.3 User Classes & Characteristics
| User Class | Characteristics |
|------------|-----------------|
| **Front‑end Developer** | Consumes API, expects JSON, needs clear status codes. |
| **Library Administrator** | Uses API (via UI or scripts) to manage catalogue and members. |
| **Automated Test Suite** | Calls each endpoint for regression testing. |

### 2.4 Operating Environment
- **Node.js** v18+ runtime
- **MongoDB** 6.x (local or Atlas)
- **Express.js** 4.x
- Environment variables via `.env` (`PORT`, `MONGO_URI`)

### 2.5 Design and Implementation Constraints
- Must use **Mongoose** for data persistence.
- All responses must conform to the **Standard Response Format** (see Section 6).
- No authentication/authorization is required for the current scope (future enhancement).

### 2.6 Assumptions & Dependencies
- MongoDB instance is reachable and the connection string is valid.
- The client will handle pagination parameters (`page`, `limit`).
- Date values are ISO‑8601 strings in UTC.

## 3. Functional Requirements

### 3.1 Book Management
| ID | Requirement |
|----|-------------|
| FR‑B‑001 | **Create Book** – `POST /api/books` – Accept a JSON payload containing `title`, `author`, `isbn`, `category`, `publishedYear`, `totalCopies`. Must validate required fields and uniqueness of `isbn`. Returns **201** with created book data. |
| FR‑B‑002 | **List Books** – `GET /api/books` – Supports optional query parameters: `search` (regex on title), `author`, `category`, `page`, `limit`. Returns paginated list with total count. |
| FR‑B‑003 | **Get Book** – `GET /api/books/:id` – Returns a single book identified by its MongoDB `_id`. |
| FR‑B‑004 | **Update Book** – `PATCH /api/books/:id` – Allows partial updates; must keep `isbn` unique. |
| FR‑B‑005 | **Delete Book** – `DELETE /api/books/:id` – Removes a book. If there are active borrow records, the operation must be prevented (return **409**). |
| FR‑B‑006 | **Get Borrow History** – `GET /api/books/:id/borrowings` – Returns all borrow records for the given book. |

### 3.2 Member Management
| ID | Requirement |
|----|-------------|
| FR‑M‑001 | **Create Member** – `POST /api/members` – Payload includes `name`, `email`, `phone`, `membershipId`. `email` and `membershipId` must be unique. |
| FR‑M‑002 | **List Members** – `GET /api/members` – Returns all members (future pagination). |
| FR‑M‑003 | **Get Member** – `GET /api/members/:id` |
| FR‑M‑004 | **Update Member** – `PATCH /api/members/:id` – Allows toggling `active` status. |
| FR‑M‑005 | **Delete Member** – `DELETE /api/members/:id` – Prevent deletion if the member has active borrowings. |
| FR‑M‑006 | **Get Member Borrowings** – `GET /api/members/:id/borrowings` |

### 3.3 Borrowing Management
| ID | Requirement |
|----|-------------|
| FR‑R‑001 | **Issue Book** – `POST /api/borrow` – Payload: `bookId`, `memberId`, `dueDate`. Must enforce **Borrowing Rules** (Section 4). Creates a borrow record with status `BORROWED` and decrements `availableCopies`. |
| FR‑R‑002 | **List Borrow Records** – `GET /api/borrow` – Returns all records; optional `status` filter (`BORROWED`/`RETURNED`). |
| FR‑R‑003 | **List Overdue** – `GET /api/borrow/overdue` – Returns records where `dueDate < now` and `status = BORROWED`. |
| FR‑R‑004 | **Return Book** – `PATCH /api/borrow/:borrowId/return` – Sets `returnedAt` to current timestamp, changes status to `RETURNED`, increments `availableCopies`. Must reject if record already returned. |

### 3.4 Library Statistics
| ID | Requirement |
|----|-------------|
| FR‑S‑001 | **Get Stats** – `GET /api/library/stats` – Returns total books, total members, total active borrowings, overdue count. |
| FR‑S‑002 | **Popular Books** – `GET /api/library/popular-books` – Returns top N books sorted by number of borrowings (default N=5). |

## 4. Business Rules (Borrowing Rules)
1. **Existence** – Book and Member must exist.
2. **Member Active** – `member.active` must be `true`.
3. **Availability** – `book.availableCopies > 0`.
4. **No Duplicate Active Borrow** – The same member cannot have an active (`BORROWED`) record for the same book.
5. **Copy Counters** – `availableCopies` is decremented on issue and incremented on successful return.
6. **Idempotent Return** – An already returned record cannot be returned again (error 409).

## 5. Non‑Functional Requirements
| Category | Requirement |
|----------|-------------|
| **Performance** | All list endpoints must respond within **200 ms** for up to 1,000 records (subject to pagination). |
| **Scalability** | The service should support horizontal scaling; state is stored in MongoDB which can be sharded. |
| **Reliability** | 99.9 % uptime; automatic reconnection logic for MongoDB connection loss. |
| **Security** | Input validation and sanitisation to prevent injection attacks. Future versions will add JWT‑based authentication. |
| **Maintainability** | Code follows the MVC pattern (`src/models`, `src/controllers`, `src/routes`). Unit tests located in `tests/` (not yet present). |
| **Portability** | Runs on any OS with Node 18+ and MongoDB 6+. |
| **Logging** | All errors are logged via `utils/response.js` with stack traces (development) or generic messages (production). |
| **Documentation** | API endpoints are described in the README and can be exported as a Postman collection (`Library Management System.postman_collection.json`). |

## 6. Standard Response Format
All successful responses must follow:
```json
{
  "success": true,
  "message": "<human readable description>",
  "data": { ... }
}
```
All error responses must follow:
```json
{
  "success": false,
  "message": "<error description>"
}
```
Appropriate HTTP status codes are defined in **Section 2.4** of the README.

## 7. External Interface Requirements
### 7.1 APIs (already listed in Functional Requirements)
Refer to the endpoint table in the README for full URL paths.

### 7.2 Data Formats
- **Request bodies** – JSON (`application/json`).
- **Response bodies** – JSON with the standard format.
- **Date fields** – ISO‑8601 strings, UTC.

## 8. System Architecture
```
client (frontend) <--HTTP/JSON--> Express.js server <--Mongoose--> MongoDB
```
- **Express.js**: Handles routing, validation middleware, and global error handling.
- **Mongoose**: Provides schema validation and ODM features.
- **MongoDB**: Persists documents for books, members, and borrow records.

## 9. Appendices
### 9.1 Glossary
- **Borrow Record** – Document linking a `book` and a `member` with issue/return timestamps.
- **Available Copies** – Number of copies of a book that are not currently borrowed.

### 9.2 Revision History
| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026‑08‑22 | Sulaiman (AI) | Initial SRS draft |

---
*Document generated automatically by Antigravity AI assistant.*
