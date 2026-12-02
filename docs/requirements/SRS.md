# Software Requirements Specification — Railway Ticket Booking System

**Version:** SRS v2.0  
**Status:** Approved baseline  
**Source:** `docs/product/PRODUCT_DISCOVERY.md` v2.0  
**Scope note:** This SRS defines product behavior only. Technical architecture is intentionally excluded.

---

## 1. Business requirements

| ID | Business requirement | Linked MVP outcome |
|---|---|---|
| BR-001 | Enable passengers to find trains and book tickets without staff assistance. | Passenger self-service booking |
| BR-002 | Allow passengers to buy multiple tickets in one booking, with no per-person ticket limit. | Multi-ticket booking |
| BR-003 | Protect each train's configured seat capacity. | No overselling |
| BR-004 | Collect one passenger name for each ticket, including tickets bought for other people. | Named tickets |
| BR-005 | Accept online payment through SSLCommerz in BDT. | Online payment |
| BR-006 | Confirm a booking only after successful payment and available capacity. | Reliable confirmation |
| BR-007 | Send booking confirmation by email to the registered email address. | Proof of booking |
| BR-008 | Provide separate passenger, operator, and admin capabilities. | Role-based operation |
| BR-009 | Let operator/admin staff create trains; let Operators update trains they own while preserving booking integrity. | Train management |
| BR-010 | Let operator/admin staff view bookings. | Staff visibility |
| BR-011 | Exclude cancellation, refund workflow, waitlist, seat class, seat selection, seat holds, and automatic refunds from MVP. | Simple MVP scope |
| BR-012 | Show a clear refund notice when payment succeeds but tickets are no longer available. | Paid-but-unconfirmed handling |

---

## 2. User roles and permissions

### 2.1 Roles

| ID | Role | Description |
|---|---|---|
| ROLE-001 | Passenger | External user who searches trains, books tickets, pays, and views own bookings. |
| ROLE-002 | Operator | Staff user who manages train data and views bookings. |
| ROLE-003 | Admin | Staff user who manages users/roles, train data, and views all bookings. |

**Access context:** Unauthenticated visitors are treated as **Guest**. Guest is not a user role; it is an access state.

### 2.2 Permission matrix

| ID | Capability | Guest | Passenger | Operator | Admin |
|---|---|---:|---:|---:|---:|
| PERM-001 | Search trains | No | Yes | Yes | Yes |
| PERM-002 | Register passenger account | Yes | No | No | No |
| PERM-003 | Log in | Yes | Yes | Yes | Yes |
| PERM-004 | Book tickets | No | Yes | No | No |
| PERM-005 | View own bookings | No | Yes | No | No |
| PERM-006 | View all bookings | No | No | Yes | Yes |
| PERM-007 | Create trains | No | No | Yes | Yes |
| PERM-008 | Update own trains, including capacity | No | No | Yes | No |
| PERM-009 | Manage users and roles | No | No | No | Yes |
| PERM-010 | Manually create/amend bookings | No | No | No | No |
| PERM-011 | Cancel or use in-product refund workflow | No | No | No | No |
| PERM-012 | Join a waitlist | No | No | No | No |
| PERM-013 | Automatic refund | No | No | No | No |

---

## 3. Functional requirements

### 3.1 Accounts and access

| ID | Requirement |
|---|---|
| FR-001 | The system shall allow a Guest to register a passenger account. |
| FR-002 | The system shall allow a registered user to log in. |
| FR-003 | The system shall require an authenticated user to search trains; no role-specific permission is required. |
| FR-004 | The system shall require an authenticated Passenger before accepting a booking submission or showing passenger booking history. |

### 3.2 Train search and discovery

| ID | Requirement |
|---|---|
| FR-005 | The system shall accept departure station, destination station, and journey date. The date is carried through the search flow but does not filter dated schedules until DAMB-001 is resolved. |
| FR-006 | For each active train whose ordered route contains the selected stations in travel order, the system shall display train name/number, the complete route, selected boarding/destination stations, available times, computable journey duration, and the fare for the selected route. |
| FR-007 | The system shall display all train times in Bangladesh timezone. |
| FR-008 | The system shall display all fares in BDT. |

### 3.3 Booking creation

| ID | Requirement |
|---|---|
| FR-009 | A Passenger shall be able to select one train and a ticket quantity between 1 and the displayed remaining seats for that train. |
| FR-010 | The system shall require exactly one passenger name per selected ticket before the booking can be submitted. |
| FR-011 | When provider-reported payment success is received, the system shall re-check current seat availability for the selected train. |
| FR-012 | If current availability is sufficient, the system shall confirm the booking; if it is not sufficient, the system shall not confirm the booking and shall show the approved refund message. |
| FR-013 | The system shall prevent confirmed tickets for a train from exceeding that train's configured capacity. |

### 3.4 Payment and confirmation

| ID | Requirement |
|---|---|
| FR-014 | The system shall route booking payment through SSLCommerz using the payment methods configured for the SSLCommerz account. |
| FR-015 | The system shall create a confirmed booking only after provider-reported payment success and sufficient current availability. |
| FR-016 | The system shall assign a booking reference to every confirmed booking. |

### 3.5 Refund notice

| ID | Requirement |
|---|---|
| FR-030 | When payment succeeds but sufficient availability is not present, the system shall display exactly: “Ticket is not available anymore. Your money will be refunded in 48 hours.” |
| FR-031 | The system shall not automatically refund payments. |
| FR-032 | Manual refund processing is outside the application and is not an MVP system capability. |

### 3.6 Email and booking history

| ID | Requirement |
|---|---|
| FR-017 | After a booking is confirmed, the system shall send a confirmation email to the registered email address containing booking reference, train details, passenger names, and total amount paid. |
| FR-018 | The system shall allow a Passenger to view only their own confirmed bookings. |
| FR-019 | Each passenger history record shall show booking reference, train details, passenger names, total paid, and confirmation status. |

### 3.7 Staff capabilities

| ID | Requirement |
|---|---|
| FR-020 | An Operator or Admin shall be able to create a train using train name/number, origin, destination, departure time, arrival time, fare, and a positive integer capacity. |
| FR-021 | An Operator shall be able to update editable fields on a train they own; route or fare changes shall be rejected while bookings reference that train. |
| FR-022 | The system shall accept a positive integer capacity on train creation and update, and reject an update that would set capacity below confirmedCount. |
| FR-023 | An Operator or Admin shall be able to view all bookings. |
| FR-024 | An Admin shall be able to create users and change user roles. |
| FR-025 | The system shall enforce PERM-001 through PERM-013 for every capability, regardless of how the capability is accessed. |
| FR-033 | An authenticated Operator shall be able to retrieve only trains whose `operatorId` matches the Operator's session user id, sorted newest first. |
| FR-034 | An authenticated Operator shall be able to retrieve complete details for a train only when its id and session-derived `operatorId` match. |
| FR-035 | An Operator shall be able to delete an owned train only when no booking history or separate schedule dependency exists; booking and payment records shall never be changed by train deletion. |

### 3.8 Explicit MVP exclusions

| ID | Requirement |
|---|---|
| FR-026 | The system shall not provide cancellation, refund workflow, or waitlist capabilities in MVP. |
| FR-027 | The system shall not provide seat class or seat number selection in MVP. |
| FR-028 | The system shall not allow staff to manually create or amend bookings in MVP. |
| FR-029 | The system shall not provide seat holds in MVP. |

---

## 4. Non-functional requirements

| ID | Requirement | Measurement |
|---|---|---|
| NFR-001 | The confirmed ticket count for any train shall never exceed that train's configured capacity. | Concurrent successful payment confirmations for one train result in a confirmed count no greater than its capacity. |
| NFR-002 | Every restricted capability shall be denied to users without the permission defined in PERM-001 through PERM-013. | Unauthorized attempts return an access-denied result and expose no restricted booking data. |
| NFR-003 | All displayed train times shall conform to Bangladesh timezone. | Search results, booking confirmation, email, and booking history show times aligned with Bangladesh timezone. |
| NFR-004 | All displayed and charged monetary amounts shall be in BDT. | Search results, checkout, confirmation email, and booking history show BDT. |
| NFR-005 | Confirmed bookings shall be immutable in MVP. | No passenger or staff flow can edit or delete a confirmed booking. |
| NFR-006 | Confirmation email content shall match the confirmed booking record. | Booking reference, train details, passenger names, and total paid in the email match the booking record. |
| NFR-007 | The booking flow shall not ask passengers to enter payment card details directly. | The passenger is directed to SSLCommerz for payment entry. |
| NFR-008 | Availability displayed before payment shall be treated as advisory; availability at payment success is authoritative. | Confirmation occurs only after the payment-success availability check. |
| NFR-009 | The refund message shall be displayed exactly as approved. | UI test verifies exact text: “Ticket is not available anymore. Your money will be refunded in 48 hours.” |
| NFR-010 | No automatic refund capability shall exist in MVP. | No user flow or system behavior initiates a refund. |

**Unspecified NFRs:** Performance thresholds, uptime targets, accessibility level, browser/device support, and data-retention rules are deferred to a future version under AMB-011.

---

## 5. Constraints, exceptional scenarios, and deferred items

### 5.1 Constraints

| ID | Constraint |
|---|---|
| CON-001 | Train capacity is a positive integer and cannot be lower than confirmedCount. |
| CON-002 | No seat hold exists in MVP. |
| CON-003 | Route fares are stored per consecutive stop pair; a selected journey fare is the sum of its segment fares. Legacy trains without a mapped route support exact origin-to-destination search using their existing full-route fare. |
| CON-004 | No seat class or seat number exists in MVP. |
| CON-005 | No per-passenger ticket limit exists; quantity is constrained only by remaining seats. |
| CON-006 | Currency is BDT. |
| CON-007 | Timezone is Bangladesh timezone. |
| CON-008 | Payment provider is SSLCommerz using standard enabled methods. |
| CON-009 | Email is the only MVP notification channel. |
| CON-010 | Only three roles exist: Passenger, Operator, Admin. |
| CON-011 | Cancellation, refund workflow, waitlist, seat selection, manual staff booking creation/amendment, and automatic refund are out of MVP scope. |
| CON-012 | The approved refund message must be shown when payment succeeds but tickets are unavailable. |
| CON-013 | Manual refunds are handled outside the application. |

### 5.2 Exceptional scenarios

| ID | Scenario | Defined MVP outcome |
|---|---|---|
| EX-001 | A passenger requests more tickets than remaining seats. | The booking is rejected before payment. |
| EX-002 | A train has zero remaining seats. | No further ticket quantity can be selected for that train. |
| EX-003 | The number of passenger names does not equal ticket quantity. | The booking cannot be submitted until the counts match. |
| EX-004 | Payment succeeds but seats are no longer available. | No booking is confirmed; the approved refund message is shown; refund is manual and outside the application. |
| EX-005 | A user without permission attempts a restricted capability. | Access is denied and restricted booking data is not shown. |
| EX-006 | An Operator attempts to reduce train capacity below confirmedCount. | The change is rejected and capacity remains unchanged. |
| EX-007 | Staff attempt to cancel, refund, waitlist, manually amend, or manually create a booking. | The capability is unavailable in MVP. |
| EX-008 | Payment fails, is cancelled at the gateway, or returns an uncertain status. | Exact user-facing behavior is deferred to a future version. |
| EX-009 | Confirmation email delivery fails. | Retry and fallback behavior are deferred to a future version. |
| EX-010 | A search returns no trains. | Presentation behavior is deferred to a future version. |
| EX-011 | Duplicate booking submissions or repeated payment confirmations occur. | Product behavior is deferred; technical idempotency is required by architecture. |
| EX-012 | Staff need to identify payments requiring manual refund. | No in-app tracking or admin exception view is defined for MVP. |

### 5.3 Deferred and resolved items

| ID | Item | Status |
|---|---|---|
| AMB-001 | Payment-success-after-hold-expiry | Resolved by removing holds from MVP; replaced by EX-004. |
| AMB-002 | SSLCommerz status-to-outcome mapping | Deferred to future version. |
| AMB-003 | Email delivery failure behavior | Deferred to future version. |
| AMB-004 | Zero-result search, invalid dates, identical stations, and date range | Station search resolves date-format/past-date validation, identical-station rejection, and the zero-result state. Date ranges beyond the past-date check and date-based schedule matching remain deferred under DAMB-001. |
| AMB-005 | Remaining-seat calculation | Resolved for MVP: `100 - confirmed tickets`. |
| AMB-006 | Registration field validation | Deferred to future version. |
| AMB-007 | Booking reference format | Deferred to future version. |
| AMB-008 | Duplicate submission product behavior | Deferred to future version. |
| AMB-009 | Initial Admin provisioning | Deferred; operational bootstrap required before launch. |
| AMB-010 | Support path for issues | Deferred to future version. |
| AMB-011 | Performance, uptime, accessibility, browser/device, retention, audit | Deferred to future version. |
| AMB-012 | Formatting rules for names, train fields, and money | Deferred to future version. |
| AMB-013 | Internal tracking for manual refunds | Deferred to future version. |

---

## 6. User stories and acceptance criteria

### US-001 — Search trains

| AC ID | Acceptance criterion | Linked requirements |
|---|---|---|
| AC-US-001-01 | Given a valid session, departure station, destination station, and non-past journey date, the system searches active trains whose ordered route contains the stations in travel order. | FR-003, FR-005 |
| AC-US-001-02 | Each displayed train includes its name/number, complete route, selected boarding/destination stations, available journey times, duration when calculable, and selected-route fare. | FR-006 |
| AC-US-001-03 | Displayed train times are in Bangladesh timezone. | FR-007 |
| AC-US-001-04 | Displayed fares are in BDT. | FR-008 |

### US-002 — Register and log in

| AC ID | Acceptance criterion | Linked requirements |
|---|---|---|
| AC-US-002-01 | A Guest can register a passenger account. | FR-001 |
| AC-US-002-02 | A registered user can log in. | FR-002 |
| AC-US-002-03 | An unauthenticated user cannot submit a booking. | FR-004 |

### US-003 — Book tickets

| AC ID | Acceptance criterion | Linked requirements |
|---|---|---|
| AC-US-003-01 | The passenger can select a ticket quantity from 1 up to the displayed remaining seats. | FR-009 |
| AC-US-003-02 | The system requires one passenger name per selected ticket. | FR-010 |
| AC-US-003-03 | No seat hold is created before payment. | FR-029 |
| AC-US-003-04 | No booking can cause confirmed tickets for a train to exceed its configured capacity. | FR-013, NFR-001 |

### US-004 — Pay and confirm or show refund notice

| AC ID | Acceptance criterion | Linked requirements |
|---|---|---|
| AC-US-004-01 | Payment is performed through SSLCommerz. | FR-014 |
| AC-US-004-02 | Available payment methods match configured SSLCommerz methods. | FR-014 |
| AC-US-004-03 | On payment success, the system re-checks current availability. | FR-011, NFR-008 |
| AC-US-004-04 | If availability is sufficient, the booking is confirmed and a booking reference is assigned. | FR-012, FR-015, FR-016 |
| AC-US-004-05 | If availability is insufficient, no booking is confirmed. | FR-012 |
| AC-US-004-06 | If availability is insufficient, the exact approved refund message is shown. | FR-030, NFR-009 |
| AC-US-004-07 | No automatic refund is initiated. | FR-031, NFR-010 |

### US-005 — Receive confirmation email

| AC ID | Acceptance criterion | Linked requirements |
|---|---|---|
| AC-US-005-01 | A confirmation email is sent after the booking is confirmed. | FR-017 |
| AC-US-005-02 | The email is sent to the registered email address. | FR-017 |
| AC-US-005-03 | The email contains required booking fields. | FR-017, NFR-006 |

### US-006 — View own booking history

| AC ID | Acceptance criterion | Linked requirements |
|---|---|---|
| AC-US-006-01 | A passenger sees only their own confirmed bookings. | FR-018 |
| AC-US-006-02 | Each record shows required booking fields. | FR-019 |

### US-007 — Manage trains

| AC ID | Acceptance criterion | Linked requirements |
|---|---|---|
| AC-US-007-01 | Operator/Admin can create a train with required fields. | FR-020 |
| AC-US-007-02 | An Operator can update editable fields on a train they own. | FR-021 |
| AC-US-007-03 | Capacity updates are positive integers and cannot reduce capacity below confirmed tickets. | FR-022 |

### US-008 — View all bookings

| AC ID | Acceptance criterion | Linked requirements |
|---|---|---|
| AC-US-008-01 | Operator/Admin can view all bookings. | FR-023 |
| AC-US-008-02 | Passenger cannot view all bookings. | FR-025 |

### US-009 — Manage users and roles

| AC ID | Acceptance criterion | Linked requirements |
|---|---|---|
| AC-US-009-01 | Admin can create users. | FR-024 |
| AC-US-009-02 | Admin can change roles among Passenger, Operator, and Admin. | FR-024 |
| AC-US-009-03 | Operator cannot manage users or roles. | FR-025 |

### US-010 — Enforce MVP boundaries

| AC ID | Acceptance criterion | Linked requirements |
|---|---|---|
| AC-US-010-01 | No cancellation, refund workflow, or waitlist capability is available. | FR-026 |
| AC-US-010-02 | No seat class or seat number selection is available. | FR-027 |
| AC-US-010-03 | No staff user can manually create or amend a booking. | FR-028 |
| AC-US-010-04 | No seat hold is available. | FR-029 |
| AC-US-010-05 | No automatic refund is available. | FR-031 |

---

## 7. MVP and future scope

### 7.1 MVP scope

The MVP includes requirements supporting:

- Passenger registration/login
- Public train search
- Multi-ticket booking with passenger names
- Payment-time availability confirmation
- Positive integer capacity configured per train and constrained by confirmedCount
- SSLCommerz payment in BDT
- Confirmed bookings with booking references
- Confirmation email
- Passenger booking history
- Operator/admin train management
- Operator/admin booking visibility
- Admin user/role management
- Approved refund notice for paid-but-unconfirmed cases
- Manual refund outside the application

### 7.2 Future scope

Deferred or explicitly out of MVP:

- 10-minute seat hold
- Automatic refund
- In-app refund tracking/admin exception view
- Cancellation
- Refund workflow
- Waitlist
- Seat classes
- Seat number assignment
- SSLCommerz failure/cancel/pending status flows
- Capacity editing
- Manual staff booking creation/amendment
- Multi-leg or connecting journeys
- Dynamic pricing
- Coupons and discounts
- SMS or push notifications
- External timetable integrations
- Advanced reporting/analytics
- Dedicated support UI
- Legal/tax documents such as invoices or receipts

---

## 8. Requirement status note

All deferred items have been explicitly accepted as future-version work. No MVP behavior has been invented for them.
