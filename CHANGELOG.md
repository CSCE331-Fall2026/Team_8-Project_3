# Changelog

## Sprint 1

### Back-end
- Added CRUD endpoints for menu items, orders, and inventory
- Refactored project 2 back-end for project 3's back-end
- Migrated data from project 2's database to GCP CloudSQL

### Front-end
- Created GUI views for costumer and cashier views
- Created a test front-end to examine whether back-end works
- Drew out designs for each front-end view

### Deployment
- Set up Render to host website



## Sprint 2

### Back-end
- Implemented authentication with Firebase
- Added rewards systems
- Resolved issues regarding Render and deployment

### Front-end
- Created GUI views for all views
- Implemented functionality for all views
- Connected front-end views to database



## Sprint 3

### Back-end
- `menu_items.premium_reward_cost`: Reward point cost derived from `premium_charge` (10 points per dollar, rounded half-up)
- `menu_items.image_path`: Image filename path for menu items (nullable)
- `combos.rewards_cost`: Reward point cost derived from `combo_price` (10 points per dollar, rounded half-up)
- `combos.image_path`: Image filename path for combo options
- `orders.rewards_earned`: Reward points earned from `order_total` (1 point per dollar, rounded up)
- `orders.rewards_spent`: Total reward points spent across line items in an order
- `order_details.paid_with_rewards`: Boolean flag indicating whether a line item was redeemed with rewards instead of cash (`order_total`)[cite: 1, 2]
- Implemented endpoints for reports in manager view

### Front-end
- Redesigned Customer view
- Implemented graphs/reports for manager view
- Implemented mobile view
