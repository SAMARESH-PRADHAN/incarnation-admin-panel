# Incarnation Commerce Suite

# INCARNATION ADMIN PANEL — PREMIUM E-COMMERCE ADMIN DASHBOARD

Build a complete, premium, professional, responsive **frontend-only e-commerce admin panel** called **“Incarnation Admin Panel”**.

This admin panel is for an e-commerce website that primarily sells **customizable uniforms, apparel, and exclusive ready-made products**.

## IMPORTANT DEVELOPMENT RULES

- FRONTEND ONLY.
- NO backend.
- NO database.
- NO API integration.
- Use **localStorage** as the complete persistence layer.
- Use realistic demo/seed data so every page looks populated and functional on first launch.
- All CRUD operations must actually work using localStorage.
- Add, edit, delete, activate, deactivate, filter, search, sort, view and update data should work in the browser.
- Refreshing the page must preserve locally created/edited data.
- Do not create fake API calls.
- Do not create unnecessary backend files.
- Use reusable components and clean architecture.
- Do not break routing.
- Make the entire admin panel responsive for desktop, tablet and mobile.
- The interface must feel like a **real premium production e-commerce admin dashboard**, not a basic CRUD template.

---

# 1. TECHNOLOGY & UI STACK

Use a modern frontend architecture.

Preferred:

- React
- TypeScript
- Vite
- TanStack Router
- Tailwind CSS
- shadcn/ui
- Lucide React icons
- Recharts for analytics
- localStorage for persistence

Use reusable components throughout the project.

Create a clean structure such as:

```text
src/
 ├── components/
 │   ├── layout/
 │   ├── sidebar/
 │   ├── header/
 │   ├── dashboard/
 │   ├── tables/
 │   ├── forms/
 │   ├── modals/
 │   ├── charts/
 │   └── ui/
 │
 ├── pages/
 │   ├── Dashboard
 │   ├── Reports
 │   ├── Products
 │   ├── ExclusiveProducts
 │   ├── PrintSettings
 │   ├── Discounts
 │   ├── Coupons
 │   ├── Orders
 │   ├── OrderDetails
 │   ├── OrderUpdates
 │   ├── Customers
 │   ├── Payments
 │   └── Reviews
 │
 ├── data/
 ├── types/
 ├── hooks/
 ├── utils/
 ├── lib/
 └── styles/
```

Use strongly typed TypeScript interfaces for all major entities.

---

# 2. BRANDING & VISUAL DIRECTION

The admin panel brand name is:

**INCARNATION ADMIN PANEL**

Design it as a premium modern fashion/e-commerce management platform.

Visual direction:

- Premium
- Minimal
- Elegant
- Professional
- Modern
- Clean
- High-end fashion/e-commerce aesthetic
- Excellent typography
- Excellent spacing
- Subtle shadows
- Rounded cards
- Clean tables
- Premium charts
- Smooth hover states
- Smooth transitions
- Strong visual hierarchy

Avoid:

- Cheap-looking dashboard templates
- Excessive gradients
- Excessive colorful cards
- Clutter
- Oversized elements
- Cartoonish UI
- Generic Bootstrap-style appearance

Use a sophisticated neutral visual system with strong contrast and restrained accent colors.

The admin panel should visually communicate:

**Fashion + E-commerce + Business Intelligence + Order Management**

---

# 3. GLOBAL ADMIN LAYOUT

Create a complete responsive admin layout.

## Desktop

Left sidebar:

- Incarnation logo/name
- Dashboard
- Reports
- Products
- Exclusive Products
- Print Settings
- Discounts
- Coupon Codes
- Orders
- Order Updates
- Customers
- Payments
- Reviews

Bottom of sidebar:

- Admin profile
- Settings
- Logout

Top header:

- Breadcrumb
- Page title
- Search
- Notifications
- Admin profile
- Mobile menu button

## Mobile

Use:

- Collapsible sidebar/drawer
- Mobile-friendly header
- Responsive tables
- Horizontal table scrolling where necessary
- Cards for complicated data
- Responsive filters
- Responsive forms
- Bottom spacing so content never gets hidden

---

# 4. PRODUCT CATEGORIES

The main product categories are:

## Medical Uniform

Subcategories:

1. Scrub Suit
2. Aprons

## Corporate Uniform

Subcategories:

1. Shirt
2. Trouser
3. Blazer

## Hotel Uniform

Subcategories:

1. Aprons
2. Shirt
3. Trouser
4. Blazer
5. Chef Coat
6. Wisecoat

## Industrial Uniform

Subcategories:

1. Safety Jacket
2. Shirt
3. Trouser
4. Dungree

## Security Guard Uniform

Subcategories:

1. Shirt
2. Pant

## T-Shirts

Subcategories:

1. Round Neck
2. Polo T-Shirt

Create a centralized category/subcategory configuration so the same structure can be reused in:

- Products
- Print Settings
- Discounts
- Reports
- Orders
- Reviews
- Filters

Whenever an admin selects a category, the subcategory dropdown must dynamically display only the subcategories belonging to that category.

---

# 5. EXCLUSIVE PRODUCTS

There is a separate section called:

**Incarnation Exclusive Products**

These are **ready-made products**.

They are NOT customizable products.

Therefore, exclusive products must NOT have:

- Category
- Subcategory

in their add/edit form.

Otherwise, the Exclusive Products section should work similarly to the Products section.

---

# 6. DASHBOARD PAGE

Create a premium analytics dashboard.

The dashboard should provide daily, weekly and monthly business insights.

At the top provide a period selector:

- Today
- Yesterday
- This Week
- Last Week
- This Month
- Last Month
- Custom Range

Show KPI cards:

- Total Sales
- Total Orders
- Total Customers
- Total Products
- Active Products
- Inactive Products
- Pending Payments
- Completed Payments
- Average Order Value
- Total Discounts
- Total Coupon Usage

Use trend indicators:

- percentage increase/decrease
- comparison with previous period
- up/down indicators

Charts:

### Sales Overview

Line/area chart showing:

- Revenue
- Orders

### Order Status

Donut chart:

- Order Placed
- Confirmed
- Packed
- Shipped
- Out for Delivery
- Delivered
- Cancelled

### Category Sales

Bar chart showing sales by:

- Medical Uniform
- Corporate Uniform
- Hotel Uniform
- Industrial Uniform
- Security Guard Uniform
- T-Shirts
- Exclusive Products

### Top Products

Show:

- Product
- Category
- Orders
- Quantity Sold
- Revenue

### Recent Orders

Show latest orders with:

- Order ID
- Customer
- Product
- Amount
- Payment
- Status
- Date

### Recent Customers

Show:

- Customer
- Email
- Orders
- Total Spent
- Last Order

All dashboard data must be calculated from localStorage demo data.

---

# 7. REPORTS PAGE

Create a dedicated business intelligence/reporting page.

Allow admin to select:

- Daily
- Weekly
- Monthly
- Custom Date Range

Include date picker.

Generate analytics based on selected period.

Reports should include:

### Sales Report

- Total revenue
- Number of orders
- Average order value
- Total quantity sold

### Category Report

Show:

- Category
- Orders
- Units Sold
- Revenue
- Percentage contribution

### Subcategory Report

Show the same data by subcategory.

### Product Performance

- Product
- Units sold
- Revenue
- Orders
- Average selling price

### Customer Report

- New customers
- Returning customers
- Total customers
- Average customer spending

### Payment Report

- Paid
- Pending
- Failed
- Refunded

### Order Status Report

Show status-wise order count.

Include charts and tables.

Allow exporting reports as CSV/Excel where practical using frontend-only functionality.

---

# 8. PRODUCTS PAGE

Create a complete product management system.

Features:

- Add Product
- Edit Product
- View Product
- Activate
- Deactivate
- Delete
- Search
- Filter
- Sort
- Export Excel

## Product Table

Columns:

- Product Image
- Product Code
- Product Name
- Category
- Subcategory
- Original Price
- Final Price
- Status
- Created Date
- Actions

Actions:

- View
- Edit
- Activate/Deactivate
- Delete

Use confirmation modal before deletion.

---

# 9. ADD PRODUCT FORM

Fields:

### Basic Information

Product Code

Product Name

Description

Category

Subcategory

The subcategory must dynamically change based on selected category.

### Pricing

Original Price

Price

Final Price

Make the pricing fields clearly understandable.

### Status

- Active
- Inactive

### Product Images

Allow maximum **4 images**.

Display image previews.

Allow:

- Upload
- Preview
- Remove
- Replace

Validate image count.

### Product Overview

Create exactly these 8 fields:

1. Fabric
2. Fit
3. GSM
4. Pattern
5. Closure
6. Occasion
7. Origin
8. Colors

### Wash Care

Admin must be able to enter multiple wash-care points.

Example:

- Machine wash cold
- Wash dark colors separately
- Do not bleach
- Tumble dry low

Provide:

**Add Point**

button.

Each point should be editable/removable.

### Design Guidelines

Same point-based interface.

Example:

- Upload high-resolution artwork
- Keep important elements inside print area
- Use transparent PNG where applicable

Provide:

- Add Point
- Edit Point
- Delete Point

---

# 10. PRODUCT VIEW PAGE

When admin clicks View:

Display a premium product details page.

Show:

- Product image gallery
- Product code
- Product name
- Description
- Category
- Subcategory
- Original price
- Price
- Final price
- Status
- Product overview
- Wash care
- Design guidelines
- Created date
- Updated date

Show images in a premium gallery/lightbox.

---

# 11. PRODUCT FILTERS

Products page must include:

### Search

Search by:

- Product code
- Product name

### Category Filter

All categories.

### Subcategory Filter

Dynamic based on selected category.

### Status Filter

- All
- Active
- Inactive

### Price Range

Optional min/max price.

### Date Range

Created date range.

Include:

**Reset Filters**

button.

---

# 12. EXCEL EXPORT

Add:

**Download Excel**

button.

Export the currently relevant product data.

Include fields such as:

- Product Code
- Product Name
- Description
- Category
- Subcategory
- Original Price
- Price
- Final Price
- Status
- Fabric
- Fit
- GSM
- Pattern
- Closure
- Occasion
- Origin
- Colors
- Wash Care
- Design Guidelines
- Created Date

Use frontend-compatible Excel generation.

---

# 13. EXCLUSIVE PRODUCTS PAGE

Create:

**Incarnation Exclusive Products**

This page should have:

- Add
- Edit
- View
- Activate
- Deactivate
- Delete
- Search
- Filter
- Export

The form should be almost identical to Products.

BUT REMOVE:

- Category
- Subcategory

because these are ready-made exclusive products.

Fields:

- Product Code
- Product Name
- Description
- Original Price
- Price
- Final Price
- Status
- Up to 4 images
- Product Overview
- Wash Care
- Design Guidelines

---

# 14. PRINT SETTINGS PAGE

Create a complete dynamic print configuration management system.

The admin should be able to configure printing options according to:

**Category + Subcategory**

The frontend currently supports these print types:

## No Print

No additional options.

## DTF Print

Options:

1. Chest Print (4×4 inch)
   - ₹0/pc
   - FREE

2. Back Name (9×2 inch)
   - ₹40/pc

3. Front Print (A4)
   - ₹40/pc

4. Back Print (A4)
   - ₹40/pc

5. Front Print (A3)
   - ₹80/pc

6. Back Print (A3)
   - ₹80/pc

## Sublimation Print

Options:

1. Sublimation A4 Print
   - ₹30/pc

2. Sublimation Back Name
   - ₹20/pc

3. Sublimation Logo
   - ₹10/pc

## Embroidery Print

Option:

1. Chest Logo (1–3 thread colors)
   - ₹20/pc

---

## PRINT SETTINGS UI

Admin should select:

Category

Then:

Subcategory

Then:

Print Type

Then manage options.

Allow:

- Add Print Type
- Add Print Option
- Edit Print Option
- Delete Print Option
- Change price
- Activate/deactivate option

Example:

Medical Uniform → Scrub Suit → DTF Print → Front Print A4 → ₹40

Medical Uniform → Aprons → Embroidery → Chest Logo → ₹20

The configuration must be stored in localStorage.

---

# 15. DISCOUNTS PAGE

Create a dynamic quantity-based discount management system.

Discounts must be configurable according to:

**Category + Subcategory**

Example:

| Quantity | Price/pc |
|---|---:|
| 1–9 | ₹651 |
| 10–30 | ₹591 |
| 31–70 | ₹500 |
| 71–100 | ₹450 |
| 100+ | ₹391 |

Admin must be able to:

- Add discount row
- Edit discount row
- Delete discount row
- Change quantity range
- Change price
- Activate/deactivate discount
- Reorder rows

Each discount configuration belongs to:

Category

+

Subcategory

Make sure overlapping quantity ranges are prevented or clearly warned.

Example:

Medical Uniform → Scrub Suit

could have its own pricing tiers.

Corporate Uniform → Shirt

could have completely different tiers.

---

# 16. COUPON CODE PAGE

Create a coupon management system.

Admin can:

- Add coupon
- Edit coupon
- Delete coupon
- Activate/deactivate coupon
- Search coupon
- Filter coupon
- View usage

Coupon fields:

### Coupon Code

Example:

INCARNATION10

### Minimum Buy Quantity

Example:

5 pieces

### Minimum Order Value

Example:

₹2,000

### Discount Type

- Percentage
- Fixed Amount

### Discount Value

Example:

10%

or

₹500

### Maximum Discount

Optional.

### Valid From

### Valid Until

### Usage Limit

### Status

- Active
- Inactive

Show coupon table:

- Coupon Code
- Discount
- Minimum Quantity
- Minimum Order Value
- Validity
- Usage
- Status
- Actions

---

# 17. ALL ORDERS PAGE

Create a complete order management page.

Admin should be able to see all types of orders.

Order table:

- Order ID
- Order Date
- Customer
- Product
- Category
- Subcategory
- Quantity
- Total Amount
- Payment Status
- Order Status
- Actions

Provide:

- View
- Update Status
- Download PDF

---

# 18. ORDER FILTERS

Include:

### Search

Search:

- Order ID
- Customer name
- Email
- Phone

### Date Filter

- Today
- Yesterday
- This Week
- This Month
- Custom Range

### Category

Dynamic category filter.

### Subcategory

Dynamic based on category.

### Payment Status

- Paid
- Pending
- Failed
- Refunded

### Order Status

- Order Placed
- Confirmed
- Packed
- Shipped
- Out for Delivery
- Delivered
- Cancelled

### Amount Range

Minimum / Maximum.

### Reset Filters

All filters must work together.

---

# 19. ORDER DETAILS PAGE

Create a premium order details page.

Show:

## Order Information

- Order ID
- Order date
- Current status
- Payment status

## Customer Information

- Name
- Email
- Phone
- Billing address
- Shipping address

## Product Information

- Product
- Product code
- Category
- Subcategory
- Quantity
- Size
- Customization
- Print type
- Print options
- Price
- Discount
- GST
- Final amount

## Uploaded Files

If customer uploaded:

- Logo
- PDF
- Artwork
- Other supported files

show them here.

Provide:

**Download File**

buttons.

Do not actually upload to a server because this is frontend-only.

Use demo local files/data or browser object URLs for demonstration.

---

# 20. ORDER PDF

Add:

**Download Order PDF**

button.

Generate a professional printable order invoice/order summary entirely on the frontend.

PDF should contain:

- Incarnation branding
- Order ID
- Date
- Customer details
- Shipping address
- Product details
- Customization
- Print details
- Quantity
- Pricing
- Discount
- GST
- Total
- Payment status
- Order status

Make it print-friendly and professional.

---

# 21. ORDER UPDATES PAGE

Create a dedicated order status management page.

Admin can select an order and update its status.

Order status sequence:

1. Order Placed
2. Confirmed
3. Packed
4. Shipped
5. Out for Delivery
6. Delivered

Example:

**Order Placed — 23 Nov, 10:16 AM**

**Confirmed — 23 Nov, 10:17 AM**

**Packed — 23 Nov, 10:17 AM**

**Shipped — 23 Nov, 10:17 AM**

**Out for Delivery — 23 Nov, 10:17 AM**

**Delivered — 23 Nov, 10:17 AM**

IMPORTANT:

Every time admin changes an order status:

- Save the status
- Save exact date/time
- Add it to the order status history
- Never overwrite previous status history

The customer-facing order tracking page will later use this history.

For example:

```text
Order Placed
23 Nov 2026, 10:16 AM
✓

Confirmed
23 Nov 2026, 10:17 AM
✓

Packed
23 Nov 2026, 10:20 AM
✓

Shipped
24 Nov 2026, 09:15 AM
✓
```

Store this entire history in localStorage.

---

# 22. CUSTOMERS PAGE

Create a complete customer management system.

Show all registered customers.

Customer table:

- Customer ID
- Name
- Email
- Phone
- Total Orders
- Total Spent
- Last Order
- Status
- Registration Date

Click View to show:

### Customer Profile

- Name
- Email
- Phone
- Address
- City
- State
- PIN
- Country

### Purchase Summary

- Total Orders
- Total Spent
- Average Order Value
- Last Order
- First Order

### Order History

Show:

- Order ID
- Date
- Product
- Quantity
- Amount
- Payment
- Status

### Customer Analytics

Show:

- Total orders
- Total spending
- Average order value
- Most purchased category
- Most purchased product

Calculate these values from localStorage order data.

---

# 23. PAYMENTS PAGE

Create a payment management and analytics page.

Show all payment records.

Columns:

- Payment ID
- Order ID
- Customer
- Amount
- Payment Method
- Payment Status
- Transaction Date
- Transaction Reference

Payment statuses:

- Paid
- Pending
- Failed
- Refunded
- Partially Paid

Dashboard cards:

- Total Payments
- Successful Payments
- Pending Payments
- Failed Payments
- Refunded Amount
- Total Revenue

Filters:

- Date
- Payment status
- Payment method
- Amount
- Order ID
- Customer

Show payment analytics using charts.

---

# 24. REVIEWS PAGE

Create a complete review management and analysis page.

Show all customer reviews.

Fields:

- Review ID
- Customer
- Product
- Category
- Subcategory
- Rating
- Review
- Date
- Status

Rating:

1–5 stars.

Admin can:

- View review
- Approve
- Hide
- Delete

---

# 25. REVIEW ANALYTICS

At the top show:

- Total Reviews
- Average Rating
- 5 Star
- 4 Star
- 3 Star
- 2 Star
- 1 Star

Charts:

### Rating Distribution

Bar chart.

### Category-wise Rating

Show:

- Category
- Reviews
- Average Rating

### Subcategory-wise Rating

Show:

- Subcategory
- Reviews
- Average Rating

### Product-wise Rating

Show:

- Product
- Reviews
- Average Rating

Add filters:

- Category
- Subcategory
- Rating
- Date
- Status

---

# 26. LOCAL STORAGE ARCHITECTURE

Create a proper localStorage data layer.

Use separate keys such as:

```text
incarnation_products
incarnation_exclusive_products
incarnation_print_settings
incarnation_discounts
incarnation_coupons
incarnation_orders
incarnation_order_status_history
incarnation_customers
incarnation_payments
incarnation_reviews
incarnation_admin_settings
```

Create reusable utilities/hooks such as:

```text
useLocalStorage()
storageService
seedDemoData()
```

Do not scatter direct localStorage operations throughout every component.

Centralize storage operations.

Implement CRUD helpers:

- create
- read
- update
- delete
- toggleStatus

---

# 27. DEMO DATA

On first launch, automatically seed realistic demo data if localStorage is empty.

Do NOT create an empty dashboard.

Create realistic data for:

- 20+ products
- 10+ exclusive products
- 30+ orders
- 15+ customers
- 30+ payment records
- 25+ reviews
- multiple print configurations
- multiple discount configurations
- multiple coupon codes

Use realistic Indian business data.

Use INR pricing.

Use realistic product names such as:

- Premium Medical Scrub Suit
- Classic Doctor Apron
- Corporate Formal Shirt
- Executive Blazer
- Hotel Chef Coat
- Industrial Safety Jacket
- Security Guard Shirt
- Premium Polo T-Shirt

Use realistic order amounts and dates.

Distribute demo orders across:

- Today
- Previous days
- Previous weeks
- Previous months

This is important so the analytics charts actually demonstrate daily/weekly/monthly reporting.

---

# 28. DATA RELATIONSHIPS

The application must maintain relationships between entities.

For example:

Order:

```text
order.customerId
order.productId
order.category
order.subcategory
order.paymentId
order.statusHistory
```

Customer statistics must be calculated from orders.

Payment statistics must be calculated from payments.

Product statistics must be calculated from orders.

Review analytics must be calculated from reviews.

Dashboard analytics must be calculated from all relevant localStorage data.

Avoid hardcoding analytics numbers.

---

# 29. SEARCH, FILTER & SORTING

Tables should support:

- Search
- Filtering
- Sorting
- Pagination

Use reusable components.

For example:

```text
<DataTable />
<FilterBar />
<SearchInput />
<StatusBadge />
<ConfirmDialog />
<EmptyState />
<LoadingState />
```

Filters should be responsive.

On mobile, filters can open inside a filter drawer/modal.

---

# 30. MODALS & CONFIRMATIONS

For destructive actions:

Delete product

Delete exclusive product

Delete coupon

Delete discount

Delete print option

Delete review

Delete order-related data

Always show confirmation dialog.

Example:

**Delete Product?**

“This action cannot be undone.”

Buttons:

**Cancel**

**Delete**

For activation/deactivation also provide clear confirmation or toast feedback where appropriate.

---

# 31. TOAST NOTIFICATIONS

Use professional toast messages.

Examples:

Product added successfully.

Product updated successfully.

Product deleted successfully.

Product activated successfully.

Product deactivated successfully.

Print option updated successfully.

Discount added successfully.

Coupon created successfully.

Order status updated successfully.

Payment status updated successfully.

Review approved successfully.

---

# 32. FORM VALIDATION

All important forms must have validation.

Examples:

Product Code required.

Product Name required.

Category required.

Subcategory required.

Price must be valid.

Final price cannot be negative.

Product image maximum = 4.

Coupon code required.

Coupon discount must be valid.

Discount quantity ranges must be valid.

Print price cannot be negative.

Show inline validation messages.

Do not allow invalid data to be saved.

---

# 33. RESPONSIVE DESIGN

This is extremely important.

Desktop:

Use full sidebar + dashboard layout.

Tablet:

Collapse sidebar where appropriate.

Mobile:

Use:

- Drawer sidebar
- Mobile header
- Cards
- Horizontal table scrolling
- Responsive forms
- Stacked filter controls
- Responsive charts
- Touch-friendly buttons

Never allow text or tables to overflow the entire page unexpectedly.

---

# 34. ACCESSIBILITY

Use:

- Proper labels
- Keyboard navigation
- Focus states
- Accessible dialogs
- Accessible buttons
- Sufficient contrast
- Clear error messages

Do not rely only on color to communicate status.

---

# 35. EMPTY STATES

Every data page must have a professional empty state.

Example:

“No products found”

“Try changing your filters or add a new product.”

Buttons:

**Reset Filters**

**Add Product**

---

# 36. LOADING STATES

Even though this is localStorage, use polished loading/skeleton states where appropriate.

Do not make the interface feel instant and unfinished.

Use:

- Skeleton cards
- Skeleton tables
- Smooth transitions

where appropriate.

---

# 37. ROUTING

Create routes similar to:

```text
/admin
/admin/dashboard
/admin/reports
/admin/products
/admin/products/new
/admin/products/:id
/admin/products/:id/edit
/admin/exclusive-products
/admin/exclusive-products/new
/admin/exclusive-products/:id
/admin/print-settings
/admin/discounts
/admin/coupons
/admin/orders
/admin/orders/:id
/admin/order-updates
/admin/customers
/admin/customers/:id
/admin/payments
/admin/reviews
```

Use protected-style admin layout routing even though authentication is not implemented.

---

# 38. ADMIN DEMO LOGIN

Since this is frontend-only, create a simple demo admin login screen.

Do NOT create real authentication.

Demo credentials can be:

```text
Email:
admin@incarnation.com

Password:
admin123
```

Store demo login state in localStorage.

Clearly structure this so real authentication can later replace it.

---

# 39. FUTURE BACKEND READINESS

Although this version must be frontend-only, write the code so replacing localStorage with an API later is straightforward.

For example:

```text
ProductService
OrderService
CustomerService
PaymentService
ReviewService
CouponService
DiscountService
PrintSettingsService
```

The UI should not directly depend on implementation details of localStorage.

---

# 40. PROFESSIONAL UX DETAILS

Add polished details throughout the application:

- Breadcrumbs
- Page descriptions
- Sticky table headers where appropriate
- Hover states
- Tooltips
- Dropdown menus
- Confirmation dialogs
- Toast notifications
- Status badges
- Currency formatting
- Date formatting
- Empty states
- Responsive pagination
- Export buttons
- Search shortcuts where useful
- Smooth transitions

Use consistent terminology throughout the application.

Currency:

**₹ INR**

Date format:

**DD MMM YYYY**

Time format:

**DD MMM YYYY, hh:mm A**

---

# 41. IMPORTANT BUSINESS LOGIC

## Category → Subcategory

Never show unrelated subcategories.

Example:

If category = Medical Uniform

only show:

- Scrub Suit
- Aprons

If category = Hotel Uniform

only show:

- Aprons
- Shirt
- Trouser
- Blazer
- Chef Coat
- Wisecoat

This same relationship must work everywhere.

---

# 42. PRICE LOGIC

Products have:

- Original Price
- Price
- Final Price

Discount configurations can define quantity-based prices.

Print settings add additional print charges.

Coupons can apply percentage or fixed discounts.

The admin interface should clearly display these values and calculate totals correctly in order demo data.

---

# 43. ORDER CALCULATION

For demo orders, support a structure such as:

```text
Product Base Price
+
Print Charges
-
Quantity Discount
-
Coupon Discount
+
GST
=
Final Order Total
```

Display these calculations clearly on Order Details.

---

# 44. PREMIUM DASHBOARD INTERACTIONS

Add:

- Date range picker
- Chart tooltips
- KPI comparison
- Interactive charts
- Hover states
- Quick filters
- Quick actions

Quick actions:

- Add Product
- Add Exclusive Product
- Create Coupon
- Add Discount
- Configure Print
- View Orders

---

# 45. PERFORMANCE

Avoid unnecessary re-renders.

Use reusable components.

Do not duplicate large datasets unnecessarily.

Memoize expensive calculations when appropriate.

Keep localStorage operations efficient.

Do not store enormous image files directly in localStorage unnecessarily.

For demo image handling, use suitable placeholder/demo image URLs or lightweight demo assets.

---

# 46. IMPORTANT: DO NOT CHANGE THE E-COMMERCE BUSINESS LOGIC

This admin panel is intended to manage the existing Incarnation e-commerce ecosystem.

Do not invent unrelated product categories.

Do not invent unrelated customization options.

Use exactly the category/subcategory structure and print options defined above.

Keep the architecture extensible so more categories, subcategories and print options can be added later from the admin interface.

---

# 47. FINAL QUALITY REQUIREMENT

The final result should look like a **premium commercial e-commerce admin panel**, not a coding demo.

It should feel comparable in quality to a modern SaaS/e-commerce management platform.

Prioritize:

1. Excellent UX
2. Premium visual design
3. Responsive design
4. Clean information architecture
5. Working CRUD
6. Working filters
7. Working analytics
8. Correct category/subcategory relationships
9. Persistent localStorage data
10. Realistic demo data
11. Professional order management
12. Future backend readiness

Do not leave major buttons as non-functional placeholders.

Every major action should work using localStorage.

After implementation, verify every major workflow:

- Add product
- Edit product
- View product
- Delete product
- Activate/deactivate product
- Add exclusive product
- Configure print option
- Edit print option
- Delete print option
- Add discount
- Edit discount
- Delete discount
- Add coupon
- Edit coupon
- Delete coupon
- View order
- Filter orders
- Update order status
- Verify status history
- Download order PDF
- View customer
- View payments
- Filter payments
- View reviews
- Approve/hide reviews
- Dashboard analytics
- Reports date filtering
- Excel export
- localStorage persistence
- Responsive mobile layout

Build the entire **Incarnation Admin Panel** as a cohesive, premium, production-quality frontend experience.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/098d09ce-00db-4a61-a931-4aeb83618dde).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
