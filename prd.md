# PRD: Dapur Anden - Digital Receipt Generator

Dapur Anden is a web application designed to modernize the receipt creation process for small and medium-sized restaurant owners (UMKM). Currently, many such businesses rely on manual, paper-based methods, which are inefficient, prone to errors, and difficult to track. This leads to lost records, unprofessional customer interactions, and no easy way to analyze sales data.

This product solves the problem by providing a simple, digital platform for creating, storing, sharing, and exporting professional-looking receipts. Users can generate a receipt in seconds, save it automatically, export it as a PDF or image, and share it directly with customers via messaging apps or email. Dapur Anden also includes a basic sales dashboard, offering insights into daily, monthly, and yearly performance, empowering business owners to make data-informed decisions.

The initial version will focus on the core functionality of receipt management and sales reporting. By offering a streamlined, accessible tool, Dapur Anden aims to help UMKM owners improve operational efficiency, enhance customer experience, and gain better control over their financial records. The application will be built as a Progressive Web App (PWA) to ensure a reliable and fast experience across all modern web browsers on desktop and mobile devices.

## Problem Statement

### The Problem
Small restaurant owners often rely on manual, paper-based receipt books. This method presents several challenges:
*   **Inefficiency:** Writing receipts by hand is time-consuming, especially during peak hours.
*   **Lack of Professionalism:** Handwritten receipts can appear unprofessional to customers.
*   **Data Silos:** Sales data is locked in physical books, making it extremely difficult to track trends, calculate revenue, or perform any kind of business analysis.
*   **Risk of Loss:** Physical receipts can be easily lost, damaged, or misfiled, leading to inaccurate financial records.
*   **Difficult Sharing:** Sharing a physical receipt with a customer who is not present requires manual scanning or taking a photo, which is an extra, cumbersome step.

### How Dapur Anden Solves It
Dapur Anden provides a centralized digital solution that directly addresses these pain points. By digitizing the receipt process, it saves time, enhances professionalism, automatically aggregates sales data for analysis, ensures secure storage, and makes sharing with customers effortless.

## Goals & Non-Goals

### Goals
*   To provide a fast and easy way for UMKM owners to create digital receipts.
*   To securely store all generated receipts for future reference and bookkeeping.
*   To enable users to export and share receipts professionally in PDF and image formats.
*   To offer a simple, visual sales dashboard for tracking performance over time.
*   To build the application as a Progressive Web App (PWA) for an accessible, app-like experience on mobile and desktop devices.

### Non-Goals (for this version)
*   Inventory management.
*   Employee accounts or role-based access control.
*   Direct payment processing or integration with payment gateways.
*   Customer Relationship Management (CRM) features.
*   Advanced financial reporting (e.g., profit/loss statements, expense tracking).
*   Table management or order-taking functionality.

## Target Users & Personas

### Target Audience
The primary target users are owners of micro, small, and medium-sized enterprises (UMKM), particularly in the food and beverage industry (restaurants, cafes, food stalls) in Indonesia. These users are typically tech-savvy enough to use a smartphone and web applications but may not have the budget or need for a complex, full-featured Point of Sale (POS) system.

### Persona: Budi, Warung Owner
*   **Age:** 35
*   **Occupation:** Owner and operator of "Warung Sederhana," a small but popular local eatery.
*   **Goals:**
    *   Grow his business and potentially open a second location.
    *   Appear more professional to attract more customers.
    *   Better understand his daily and monthly sales without spending hours manually calculating from a notebook.
    *   Quickly provide receipts to customers who request them for expense claims.
*   **Frustrations:**
    *   He loses track of daily sales totals because the cash box and a messy notebook are his only records.
    *   Writing receipts by hand is slow during the lunch rush.
    *   He has no easy way to see if sales are growing month-over-month.
*   **Quote:** "Saya mau cara yang gampang untuk buat nota dan lihat penjualan harian saya, tanpa harus pakai sistem kasir yang mahal dan ribet." (I want an easy way to make receipts and see my daily sales, without using an expensive and complicated cashier system.)

## User Stories / Use Cases

| As a... | I want to... | So that I can... |
| :--- | :--- | :--- |
| Restaurant Owner | Create a new receipt with item names, quantities, and prices | Quickly generate an accurate bill for my customer. |
| Restaurant Owner | Save every receipt I create automatically | Keep a reliable record of all my transactions for bookkeeping. |
| Restaurant Owner | View a list of all past receipts | Easily find a specific transaction if a customer has a query. |
| Restaurant Owner | See a dashboard with my total sales for the day, month, and year | Understand my business performance at a glance. |
| Restaurant Owner | Export a receipt to a PDF file | Provide a professional, printable document to my customers. |
| Restaurant Owner | Export a receipt to an image file | Easily save the receipt to my device's photo gallery. |
| Restaurant Owner | Share a receipt directly from the app | Send the receipt to my customer via WhatsApp, email, or other messaging apps. |
| Restaurant Owner | Add my restaurant's name and logo to the receipt template | Customize the receipts to look professional and branded. |

## Functional Requirements

### 1. User Authentication
*   Users must be able to sign up for an account using an email and password.
*   Users must be able to log in and log out of their account.
*   A "Forgot Password" flow must be available.

### 2. Receipt Creation
*   A dedicated form to create a new receipt.
*   Fields must include:
    *   Customer Name (optional)
    *   Date (auto-populated with the current date, but editable)
    *   Line items with: Item Name, Quantity, Price per item, Total per item (auto-calculated).
*   Ability to add or remove line items dynamically.
*   The form must automatically calculate the subtotal, tax (configurable percentage), and grand total.
*   A "Save Receipt" button that finalizes and stores the receipt.

### 3. Receipt Management
*   A "History" or "Receipts" page that lists all previously created receipts in reverse chronological order.
*   Each list item should show key information like Receipt ID, Customer Name, Date, and Grand Total.
*   Users can click on a receipt from the list to view its full details.
*   From the detail view, users must have options to Export (PDF/Image) and Share.

### 4. Dashboard
*   A main dashboard view visible after login.
*   It must display key sales metrics:
    *   Total Sales Today
    *   Total Sales This Month
    *   Total Sales This Year
*   Users can filter the dashboard view by `Daily`, `Monthly`, and `Yearly` timeframes.

### 5. Export and Share
*   **Export to PDF:** Generate a clean, well-formatted PDF of the selected receipt.
*   **Export to Image:** Generate a PNG or JPEG image of the selected receipt.
*   **Share:** The "Share" button should trigger the device's native sharing functionality (Web Share API) to send the generated PDF or image to other applications (e.g., WhatsApp, Telegram, Email).

### 6. Settings
*   A settings page where users can configure:
    *   Restaurant Name
    *   Restaurant Address & Phone Number
    *   Restaurant Logo (upload image)
    *   Default Tax Rate (%)
    *   Currency Symbol (e.g., Rp)
*   This information will be used to populate the header/footer of the receipt template.

## Non-Functional Requirements

| Category | Requirement |
| :--- | :--- |
| **Performance** | - The application must load in under 3 seconds on a standard 3G connection. <br> - Receipt generation (PDF/Image) should complete within 2 seconds. |
| **Security** | - All user data, especially passwords, must be securely hashed and stored. <br> - All communication between the client and server must be encrypted via HTTPS. <br> - User data must be isolated; one user cannot see another user's receipts or sales data. |
| **Scalability** | - The architecture should support a growing number of users and receipts without significant performance degradation. <br> - The database schema should be designed for efficient querying of sales data. |
| **Accessibility** | - The application must be responsive and usable on both desktop and mobile web browsers. <br> - UI elements should have sufficient color contrast and be navigable via keyboard. |
| **Usability** | - The UI must be intuitive, requiring minimal to no training for a new user. |
| **Reliability** | - The service should have a 99.5% uptime. <br> - The PWA should have basic offline support, allowing users to view cached data even without an internet connection. |

## Scope

### In Scope (MVP)
*   User account creation and login.
*   CRUD (Create, Read, Update, Delete) functionality for receipts.
*   Basic sales dashboard (Daily, Monthly, Yearly views).
*   Export receipts to PDF and Image (PNG/JPG).
*   Share functionality using the native Web Share API.
*   Basic settings page for customizing receipt information (Name, Logo, Tax).
*   Deployment as a Progressive Web App (PWA).

### Out of Scope (Future Enhancements)
*   Inventory and stock management.
*   Multiple user roles (e.g., Admin, Cashier).
*   Advanced analytics and reporting.
*   Integration with payment gateways or hardware (printers, cash drawers).
*   Expense tracking.
*   Customer database management.
*   Multi-language support.

## Success Metrics

| Metric | Target | Measurement Method |
| :--- | :--- | :--- |
| **User Activation** | 500 active users within the first 3 months post-launch. | Count of users who have created at least one receipt. |
| **Feature Adoption** | 80% of generated receipts are either exported or shared. | Analytics tracking the "Export" and "Share" button clicks. |
| **Core Functionality** | 100% of created receipts are successfully saved to the database. | Database integrity checks and monitoring. |
| **User Engagement** | Average of 10 receipts created per active user per month. | Application analytics. |

## Milestones / Phased Rollout (Development Stages)

This section outlines the development stages for building the Dapur Anden application. Each stage represents a set of tasks to be completed to achieve a functional milestone.

### Stage 1: Foundation & Backend Setup
*   **Task 1.1: System Architecture Design:** Define the overall application architecture, choose the technology stack (e.g., Node.js/Express for backend, React/Vue for frontend, PostgreSQL/MongoDB for database).
*   **Task 1.2: Database Schema Creation:** Design and implement the database schema. Key tables/collections will include `users`, `receipts`, and `receipt_items`.
*   **Task 1.3: API Endpoint Scaffolding:** Create the basic structure for all required API endpoints as defined in the Functional Requirements (e.g., `/auth/register`, `/auth/login`, `/receipts`, `/dashboard`, `/settings`).

### Stage 2: Core User & Receipt Functionality
*   **Task 2.1: Implement User Authentication:** Build the backend logic and API endpoints for user registration, login, logout, and password recovery. Implement secure password hashing.
*   **Task 2.2: Implement Receipt CRUD Operations:** Develop the backend logic for creating, reading, updating, and deleting receipts. Ensure calculations for totals, subtotals, and taxes are accurate.
*   **Task 2.3: Frontend UI for Authentication & Receipt Creation:** Develop the user interface components for Sign Up, Login, and the Receipt Creation form. Connect these components to the backend APIs.

### Stage 3: Feature Expansion & UI Polish
*   **Task 3.1: Develop Receipt Management UI:** Build the "History" page to list all receipts. Implement the detailed receipt view.
*   **Task 3.2: Implement Export & Share Functionality:**
    *   **Backend:** Create API endpoints that generate a PDF or an image file from receipt data.
    *   **Frontend:** Integrate the export functions and implement the Web Share API for the "Share" button.
*   **Task 3.3: Build the Settings Page:** Create the UI and backend logic for users to update their restaurant information (name, logo, tax rate, etc.).

### Stage 4: Data Visualization & Finalization
*   **Task 4.1: Develop Dashboard Backend:** Create API endpoints that aggregate sales data to provide totals for "Today," "This Month," and "This Year."
*   **Task 4.2: Build the Dashboard UI:** Develop the frontend components to display the sales metrics fetched from the backend. Implement filters for different timeframes.
*   **Task 4.3: PWA Configuration:** Implement service workers and a web app manifest to make the application a fully functional Progressive Web App.
*   **Task 4.4: Testing & Quality Assurance:** Write and execute unit tests, integration tests, and end-to-end tests to ensure all functionalities work as expected and calculations are correct. Perform manual QA to fix bugs.

### Stage 5: Deployment & Launch
*   **Task 5.1: Initial Deployment (Beta):** Deploy the application to a staging or production environment. Configure CI/CD pipelines for automated deployments.
*   **Task 5.2: User Feedback Cycle:** Onboard a select group of beta testers, gather feedback on usability and functionality, and iterate on bug fixes and improvements.
*   **Task 5.3: Public Launch:** After successful beta testing, make the application publicly available.

## Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **Low User Adoption** | Medium | High | - Conduct user research with target UMKM owners before and during development. <br> - Offer a free tier to lower the barrier to entry. <br> - Focus on a simple, intuitive user experience. |
| **Data Security Breach** | Low | High | - Implement security best practices (HTTPS, password hashing, input sanitization). <br> - Regular security audits and penetration testing. |
| **Inaccurate Sales Calculations** | Medium | High | - Implement comprehensive unit and integration tests for all calculation logic. <br> - Conduct thorough manual QA with various edge cases (e.g., zero-value items, discounts, taxes). |
| **Browser Compatibility Issues** | Medium | Medium | - Test the application across major modern browsers (Chrome, Firefox, Safari) on both desktop and mobile. <br> - Use feature detection for PWA functionalities and provide fallbacks where necessary. |

## Open Questions

*   What is the monetization strategy? Will this be a freemium product, a subscription-based service, or free with ads? (Assumption: Freemium or simple subscription model).
*   Are there specific legal requirements for digital receipts in Indonesia that we need to comply with (e.g., tax information, official numbering)?
*   Should there be a feature to add a discount (percentage or fixed amount) to the total receipt?
*   Do users need to be able to edit a receipt after it has been saved? What are the implications of this for sales records?
*   How will the receipt numbering/ID system work? Should it be sequential per user or globally unique?
