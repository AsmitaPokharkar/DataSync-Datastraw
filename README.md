# DataSync — Smart Roster Management System

A browser-based workforce scheduling and roster management application built for the DataStraw Tech Internship Assessment.

**Live Application:** https://data-sync-datastraw.vercel.app/login  
**GitHub Repository:** https://github.com/AsmitaPokharkar/DataSync-Datastraw

---

## 1. Overview

DataSync helps operations managers plan, generate, review, and manage monthly employee rosters across multiple D2C brands, operational processes, and pods.

The system addresses the challenge of coordinating employee availability with brand-specific working calendars, process-level coverage requirements, weekly offs, planned leaves, public holidays, and resource allocation.

The primary objective is to make roster planning more reliable by identifying coverage gaps and scheduling conflicts before a roster is finalised.

### Key capabilities

- Centralised management of employees, brands, processes, pods, and assignments.
- Support for single-resource and multi-resource brands.
- Configurable brand and process operating calendars.
- Employee availability, weekly offs, leaves, comp-offs, and public holidays.
- Monthly roster planning and management.
- Company, pod, brand, process, and employee-oriented views.
- Conflict identification and coverage monitoring.
- Manual roster management with validation workflows.

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 |
| Language | TypeScript |
| Build tool | Vite |
| Styling | Tailwind CSS |
| Backend and Database | Supabase |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| Routing | React Router |
| Charts | Recharts |
| Date handling | date-fns |
| Validation | Zod |
| Testing | Vitest, Testing Library |
| Deployment | Vercel |
| Version control | Git and GitHub |

---

## 3. System Architecture

DataSync follows a frontend-and-managed-backend architecture.

```text
                 Operations Manager
                         |
                         v
                React + TypeScript
                         |
              Application Services
                         |
          +--------------+--------------+
          |              |              |
          v              v              v
      Employee       Roster         Conflict
      Management     Management     Validation
          |              |              |
          +--------------+--------------+
                         |
                         v
                   Supabase Client
                         |
                         v
                 Supabase Platform
                         |
             +-----------+-----------+
             |           |           |
             v           v           v
         PostgreSQL   Supabase     Row Level
          Database      Auth       Security
```

### Main data entities

- **Employees:** Employee information, availability, and pod membership.
- **Pods:** Operational teams and their pod leads.
- **Brands:** Client accounts with their operational requirements.
- **Processes:** Individual activities such as Customer Support, Abandoned Cart Conversions, and NDR.
- **Assignments:** Relationships between employees, brands, and processes.
- **Process Rules:** Operating calendars and coverage requirements.
- **Availability:** Employee availability and weekly-off information.
- **Leave and Comp-off:** Employee leave requests and compensatory offs.
- **Public Holidays:** Holiday information used during roster planning.
- **Roster and Conflicts:** Scheduling records and validation results.

The database uses relational relationships to support employees working across multiple brands and processes.

---

## 4. Demo Dataset

The application includes a fictional dataset designed to represent a realistic operations organisation.

| Entity | Demo data |
|---|---:|
| Operational pods | 8 |
| Employees | 34 |
| Pod lead relationships | 8 |
| Brands | 15 |
| Processes | 21 |
| Employee-brand-process assignments | 37 |
| Availability and weekly-off records | 52 |
| Leave and comp-off requests | 5 |
| Public holidays | 4 |

### Resource allocation patterns

The sample dataset includes:

- Single-resource brands, where one employee handles the assigned processes.
- Multi-resource brands, where two or three employees share brand responsibilities.
- Employees assigned to multiple brands or processes.
- Processes with overlapping employee assignments.
- Pod leads responsible for operational teams.

The dataset contains 12 single-resource brands and 3 multi-resource brands, representing both staffing patterns described in the assessment.

---

## 5. Scheduling Rules and Constraints

The scheduling problem involves satisfying client coverage requirements while respecting employee availability.

### Operating calendars

The application supports the following types of operating rules:

1. **365-day operations:** Includes Sundays and public holidays.
2. **Daily except public holidays:** Operates every day except designated public holidays.
3. **Sundays and public holidays off:** Does not require coverage on Sundays or public holidays.

Different processes belonging to the same brand can have different operating rules.

### Employee availability

Roster planning must account for:

- Weekly offs.
- Planned and approved leaves.
- Comp-offs.
- Public holidays.
- Employee availability.
- Employee scheduling preferences.

### Mandatory constraints versus preferences

The scheduling process distinguishes between mandatory operational requirements and employee preferences.

**Mandatory constraints:**
- Required brand and process coverage.
- Employee availability.
- Approved leave and applicable weekly offs.
- Minimum staffing requirements.
- Avoiding incompatible or overlapping assignments.

**Preferences:**
- Preferred weekly-off days.
- Employee scheduling preferences.
- Fair distribution of weekly offs.

Mandatory constraints take priority over preferences. A preference should never silently override a required client coverage condition.

---

## 6. Conflict Detection and Validation

A roster should not be considered valid merely because every employee has been assigned a working or off day.

It must also satisfy the relevant operational requirements.

The system's validation requirements include identifying:

| Conflict | Example |
|---|---|
| Coverage gap | A process requires staffing but no assigned employee is available. |
| Insufficient staffing | A process requires two employees but only one is available. |
| Employee unavailability | An employee is scheduled during approved leave. |
| Overlapping assignments | An employee receives incompatible responsibilities. |
| Weekly-off conflict | An employee's off day creates a required coverage gap. |
| Cross-brand impact | One employee's unavailability affects multiple brands. |
| Preference violation | A preferred off day cannot be accommodated. |

Unresolved mandatory conflicts should be surfaced to the operations manager rather than silently accepted.

---

## 7. Handling Changes After Roster Generation

Roster planning is an ongoing process. Employee availability and client requirements may change after an initial roster is prepared.

Consider the following scenario:

An employee is responsible for all processes assigned to a single-resource brand. The employee becomes unavailable on a day when the brand requires coverage.

The application should:

1. Record the employee's updated availability.
2. Identify affected roster assignments.
3. Re-evaluate the brand's process coverage.
4. Flag any resulting coverage gaps.
5. Help the operations manager identify possible replacement resources.
6. Validate the revised schedule before it is finalised.

For a multi-resource brand, the system should evaluate whether the remaining employees can maintain the required minimum coverage.

This approach avoids rebuilding the entire monthly roster unnecessarily.

---

## 8. Running the Project Locally

### Prerequisites

Install:

- Node.js and npm.
- Git.
- A Supabase account.

### Clone the repository

```bash
git clone https://github.com/AsmitaPokharkar/DataSync-Datastraw.git

cd DataSync-Datastraw
```

### Install dependencies

```bash
npm install
```

### Configure environment variables

Create a `.env.local` file in the project root.

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Replace the placeholder values with your Supabase project credentials.

For the repository, maintain a `.env.example` containing the same variable names and placeholder values. Never commit `.env.local` or private credentials.

### Database setup

The Supabase migrations are located in:

```text
supabase/migrations/
```

Apply the migrations to your Supabase project in chronological order.

The demo SQL seed file is located at:

```text
supabase/seed.sql
```

Run the seed script after the schema has been created. Check for existing data and unique-value conflicts before seeding a database that is already populated.

Create an operations user through Supabase Authentication before testing protected application functionality.

### Start the development server

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

### Other commands

```bash
npm run build
npm run preview
npm run test
npm run lint
```

---

## 9. Deployment

The application is deployed using Vercel.

**Live URL:** https://data-sync-datastraw.vercel.app/login

Deployment configuration:

| Setting | Value |
|---|---|
| Framework | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |
| Install command | `npm install` |
| Backend | Supabase |

The following environment variables must be configured in Vercel:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Supabase Authentication must also allow the deployed application's URL in its redirect configuration.

---

## 10. Assessment Questions — Design Decisions

### 1. How did you model employees, brands, processes, pods, and their relationships?

I used a relational database model with separate entities for employees, brands, processes, pods, and assignments.

Assignments connect employees with specific brands and processes. This avoids assuming that one employee can belong to only one brand or that one process can be handled by only one employee.

Pods organise employees into operational teams, while pod lead relationships identify the person responsible for each team.

This structure supports both single-resource and multi-resource staffing arrangements.

### 2. How does your system generate a roster and determine whether it satisfies the required constraints?

Roster planning must consider the selected month, brand and process operating calendars, employee assignments, availability, weekly offs, holidays, approved leaves, and minimum coverage.

The resulting schedule must be validated against mandatory operational constraints.

Coverage gaps, employee conflicts, and insufficient staffing must be identified before the roster is finalised.

Employee preferences are treated separately from mandatory requirements so that client coverage is not sacrificed to satisfy a preference.

### 3. How did you handle the difference between single-resource brands and brands with multiple employees?

The assignment model does not impose a fixed number of employees per brand.

A single-resource brand can have one employee assigned to all its required processes. A multi-resource brand can distribute different processes across multiple employees.

Multiple employees can also be assigned to the same process where additional coverage is required.

This makes resource allocation configurable through database relationships rather than hardcoded brand-specific logic.

### 4. What happens when an employee manages all processes for a brand but is unavailable on a required working day?

The affected employee's assignments must be checked against the brand's operating calendar.

If the brand requires coverage and no alternative assigned resource is available, the system should flag a coverage gap.

The operations manager can then consider a backup employee, reassignment, or another operational resolution.

The revised schedule must be validated before it is accepted.

### 5. How does your system handle conflicting requirements or insufficient staffing?

The system distinguishes mandatory constraints from preferences.

A mandatory conflict, such as insufficient staffing or an unavailable employee on a required coverage day, should be reported clearly.

A preference violation can be surfaced as a warning when it cannot be accommodated.

The system should not silently generate or approve a roster that violates mandatory operational requirements.

### 6. Which parts of the process did you automate, and which did you leave under human control? Why?

Data management, roster preparation, and scheduling validation are the main areas targeted for automation.

Human control remains important for operational decisions such as approving leaves, resolving unavailability conflicts, selecting replacement resources, and finalising roster changes.

This approach balances scheduling efficiency with the practical judgement required from operations managers.

### 7. If the company doubled its team and brand count, what would you change about your solution?

I would focus on scalability in both the scheduling engine and database architecture.

Potential improvements include:

- More efficient scheduling and validation algorithms.
- Database indexing for frequently queried relationships.
- Background processing for large roster-generation jobs.
- Caching frequently accessed reference data.
- Role-based permissions for larger operations teams.
- Audit logs for roster changes.
- Automated regression tests for scheduling constraints.

The relational model would remain useful because new employees, brands, processes, and assignments can be introduced without redesigning the core entities.

### 8. If you had one additional week to work on this, what would you improve first?

My first priority would be strengthening the scheduling engine and its test coverage.

I would add more automated scenarios for employee unavailability, overlapping assignments, minimum staffing, public holidays, and cross-brand coverage impacts.

I would then improve backup resource recommendations, fair weekly-off distribution, roster approval workflows, and export functionality.

Reliability and correct coverage would take priority over additional interface features.

---

## 11. Testing and Verification

Before using the application for operational decisions, the following scenarios should be tested:

- Generate a roster for a complete month.
- Verify 365-day and holiday-based operating calendars.
- Confirm minimum staffing for each required process.
- Verify that employees are not scheduled during approved leave.
- Test overlapping assignments.
- Make an employee unavailable after roster generation.
- Check the impact on single-resource and multi-resource brands.
- Validate manual changes and unresolved conflicts.
- Verify data persistence after refreshing the application.

A successful production build confirms that the application compiles; it does not by itself prove that every scheduling scenario passes.

---

## 12. Future Improvements

Potential enhancements include:

- Fair distribution of weekly offs.
- Automated roster regeneration after approved leave.
- Backup employee recommendations.
- Comparison of alternative roster plans.
- Pod lead and operations manager approval workflows.
- Notifications when published schedules change.
- CSV and Excel exports.
- AI-assisted explanations of scheduling conflicts.
- Expanded audit history and reporting.

---

## 13. Project Objective

DataSync is designed around a central operational principle:

**A roster is useful only when it satisfies the actual staffing and availability requirements of the business.**

The goal is not simply to assign working days and weekly offs, but to help operations managers understand coverage, identify conflicts, make informed changes, and maintain reliable workforce schedules.

---

**Developed as part of the DataStraw Tech Internship Assessment — Smart Roster Management System.**

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
