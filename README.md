# DineDesk – College Canteen Management Application

DineDesk is a mobile-based College Canteen Management Application developed using React Native CLI and TypeScript. It digitizes the traditional canteen food ordering process by reducing waiting time, minimizing manual work and providing a convenient food ordering experience.

The application supports both **Vegetarian and Non-Vegetarian** food items and provides separate functionalities for Students, Teachers, Canteen Staff and Admin.

## About the Project

DineDesk provides a centralized platform for managing college canteen activities. Students and teachers can browse menus, place food orders, make online payments and track their orders. Canteen staff can manage incoming orders and update preparation statuses, while administrators manage users, staff, menus, transactions and other canteen operations.

## User Roles

- **Admin:** Manages users, staff, food menus, orders, transactions, feedback, loyalty rewards and canteen settings.
- **Canteen Staff:** Views incoming orders, checks order details, manages food availability and updates order preparation status.
- **Students:** Browse food items, place orders, make payments, track orders and earn loyalty points.
- **Teachers:** Access the same food ordering facilities as students.

## Key Features

### User Features
- User registration and login
- Browse vegetarian and non-vegetarian food items
- View food images, descriptions and prices
- Filter food items by category
- Add, update and remove cart items
- Place food orders
- Online payments through Razorpay
- Order tracking with real-time status updates
- Order history and transaction history
- Wishlist and favourite food items
- Loyalty points and rewards
- Submit ratings and feedback

### Staff Features
- Staff login and dashboard
- View incoming orders
- View customer and order details
- Check order token numbers
- Update order status
- Manage food availability

### Admin Features
- Admin dashboard
- User management
- Staff management
- Food menu management
- Order monitoring
- Transaction management
- Feedback management
- Loyalty and rewards management
- Canteen business settings

## Order Processing

Orders follow these statuses:

1. **Pending** – Order received by the canteen.
2. **Preparing** – Food preparation has started.
3. **Ready** – Food is ready for pickup.
4. **Completed** – Food has been collected.

## Technology Stack

| Category | Technologies |
|---|---|
| Mobile Development | React Native CLI |
| Programming Language | TypeScript |
| Backend and Authentication | Supabase |
| Database | PostgreSQL |
| Payment Gateway | Razorpay |
| Local Storage | AsyncStorage |
| Navigation | React Navigation |

## Database Modules

The application uses Supabase PostgreSQL to manage:

- Profiles
- Menu_Items
- Orders
- Order_Items
- Transactions
- Loyalty_Rewards
- Feedback
- Wishlist
- Business_Settings

## Application Workflow

1. Users register and log in.
2. The application identifies their role and opens the appropriate dashboard.
3. Students and teachers browse available food items.
4. Users add items to their cart and proceed to checkout.
5. Payments are processed through the available payment gateway.
6. Orders are created with a unique token number.
7. Staff receive incoming orders and update preparation statuses.
8. Users track their orders until completion.
9. Users can earn loyalty points and submit feedback.
10. Admin monitors and manages overall canteen operations.

## Installation and Setup

### Prerequisites

- Node.js and npm
- React Native CLI development environment
- Android Studio and Android SDK
- Supabase account and project
- Razorpay account for payment integration

### Clone the Repository

```bash
git clone https://github.com/chandanagkulal/DineDesk.git
```

### Navigate to the Project

```bash
cd DineDesk
```

### Install Dependencies

```bash
npm install
```

### Configure Environment

Configure your Supabase project credentials and Razorpay integration details using the configuration expected by the application.

Do not commit secret keys, passwords or private credentials to GitHub.

### Run the Application

Start Metro:

```bash
npm start
```

Run on Android:

```bash
npm run android
```

Refer to the React Native setup documentation if you need to configure your development environment.

## Future Enhancements

- Enhanced canteen analytics and reporting
- Improved order notifications
- Additional payment options
- Enhanced user experience and performance

## Project Information

**Project Name:** DineDesk

**Project Type:** College Canteen Management Mobile Application

**Platform:** Android Mobile Application

**Repository:** [DineDesk on GitHub](https://github.com/chandanagkulal/DineDesk)

---

Developed as a mobile application project using React Native CLI, TypeScript and Supabase.
