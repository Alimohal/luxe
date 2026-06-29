import { Injectable, signal, computed } from '@angular/core';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getApps, initializeApp } from 'firebase/app';
import { environment } from '../environments/environment';


export interface Category {
  id: number;
  label: string;
  icon: string;
  count: number;
  gradient: string;
}

export interface Product {
  name: string;
  brand: string;
  image: string;
  images: string[];
  price: number;
  oldPrice?: number;
  rating: number;
  reviews: number;
  badge?: string;
  faved: boolean;
  safe?: boolean;
  category: string;
}

export interface CartItem {
  name: string;
  brand: string;
  image: string;
  price: number;
  oldPrice?: number;
  qty: number;
  size: string;
  color: string;
  badge?: string;
  removing?: boolean;
  adding?: boolean;
}

export interface Address {
  type: string;
  name: string;
  line1: string;
  line2: string;
}

export interface ShippingMethod {
  name: string;
  sub: string;
  price: number;
}

export interface TrackingStep {
  label: string;
  sub: string;
  icon: string;
  done: boolean;
  active: boolean;
}

export interface Achievement {
  icon: string;
  label: string;
  color: string;
}

export interface ShoeDetail {
  name: string;
  brand: string;
  rating: number;
  reviews: number;
  price: number;
  oldPrice: number;
  discount: number;
  description: string;
  images: string[];
  colors: string[];
  sizes: string[];
}

export interface NavItem {
  icon: string;
  label: string;
  route: string;
}

export interface PromoCode {
  code: string;
  discount: number;
  message: string;
}

export type OrderStatus = 'pending' | 'delivered' | 'cancelled';

export interface Order {
  id: string;
  status: OrderStatus;
  date: string;
  orderId?: string;
  product: {
    name: string; brand: string; image: string;
    price: number; oldPrice?: number;
    rating: number; reviews: number;
    badge?: string; category: string;
  };
}


@Injectable({ providedIn: 'root' })
export class Data {

  navItems: NavItem[] = [
    { icon: 'home',    label: 'Home',      route: '/home1'    },
    { icon: 'compass', label: 'Explore',   route: '/explore1' },
    { icon: 'heart',   label: 'Favourite', route: '/favt'     },
    { icon: 'cart',    label: 'Cart',      route: '/cart'     },
    { icon: 'person',  label: 'Profile',   route: '/profile'  },
  ];

  get navRoutes(): string[] { return this.navItems.map(i => i.route); }
  get navIcons():  string[] { return this.navItems.map(i => i.icon);  }
 
  categories: Category[] = [
    { id: 1,  label: 'All',         icon: 'sparkles-outline',   count: 320, gradient: 'linear-gradient(135deg,#03363D,#325F64)' },
    { id: 2,  label: 'Men',         icon: 'man-outline',         count: 86,  gradient: 'linear-gradient(135deg,#4facfe,#00f2fe)' },
    { id: 3,  label: 'Women',       icon: 'woman-outline',       count: 104, gradient: 'linear-gradient(135deg,#f093fb,#f5576c)' },
    { id: 4,  label: 'Shoes',       icon: 'footsteps-outline',   count: 58,  gradient: 'linear-gradient(135deg,#43e97b,#38f9d7)' },
    { id: 5,  label: 'Bags',        icon: 'bag-outline',         count: 42,  gradient: 'linear-gradient(135deg,#fa709a,#fee140)' },
    { id: 6,  label: 'Accessories', icon: 'watch-outline',       count: 37,  gradient: 'linear-gradient(135deg,#a18cd1,#fbc2eb)' },
    { id: 7,  label: 'Luxury',      icon: 'diamond-outline',     count: 19,  gradient: 'linear-gradient(135deg,#ffd700,#ff8c00)' },
    { id: 8,  label: 'Streetwear',  icon: 'shirt-outline',       count: 63,  gradient: 'linear-gradient(135deg,#0f2027,#2c5364)' },
    { id: 9,  label: 'Sale',        icon: 'pricetag-outline',    count: 71,  gradient: 'linear-gradient(135deg,#f7971e,#03363D)' },
    { id: 10, label: 'New',         icon: 'flash-outline',       count: 28,  gradient: 'linear-gradient(135deg,#11998e,#38ef7d)' },
    { id: 11, label: 'Trending',    icon: 'trending-up-outline', count: 45,  gradient: 'linear-gradient(135deg,#6a11cb,#2575fc)' },
    { id: 12, label: 'Kids',        icon: 'people-outline',      count: 33,  gradient: 'linear-gradient(135deg,#f9d423,#ff4e50)' },
    { id: 13, label: 'Sports',      icon: 'barbell-outline',     count: 54,  gradient: 'linear-gradient(135deg,#00b09b,#96c93d)' },
    { id: 14, label: 'Summer',      icon: 'sunny-outline',       count: 29,  gradient: 'linear-gradient(135deg,#f7b733,#fc4a1a)' },
    { id: 15, label: 'Beauty',      icon: 'flask-outline',       count: 41,  gradient: 'linear-gradient(135deg,#c471ed,#f64f59)' },
  ];

  sortOptions  = ['Popular', 'Newest', 'Rating'];

  priceOptions = [
    { key: '',        label: 'Any'       },
    { key: 'u50',     label: 'Under $50' },
    { key: '50-100',  label: '$50–$100'  },
    { key: '100-200', label: '$100–$200' },
    { key: 'o200',    label: 'Over $200' },
  ];

  ratingOptions = [0, 3.5, 4.0, 4.5];

  badgeOptions  = ['', 'NEW', 'SALE', 'HOT'];

  allProducts: Product[] = [
    {
      name: 'Classic Oxford Shirt', brand: 'LUXE', category: 'Men',
      image: 'https://images.pexels.com/photos/4443831/pexels-photo-4443831.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/4443831/pexels-photo-4443831.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/14325513/pexels-photo-14325513.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/6616649/pexels-photo-6616649.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 49.99, oldPrice: 69.99, rating: 4.4, reviews: 134, badge: 'SALE', faved: false, safe: true,
    },
    {
      name: 'Slim Chino Trousers', brand: 'Urban Co', category: 'Men',
      image: 'https://images.pexels.com/photos/27584193/pexels-photo-27584193.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/27584193/pexels-photo-27584193.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/9464625/pexels-photo-9464625.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/2897539/pexels-photo-2897539.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 59.99, rating: 4.3, reviews: 98, faved: false, safe: true,
    },
    {
      name: 'Minimal Hoodie', brand: 'LUXE', category: 'Men',
      image: 'https://images.pexels.com/photos/8217308/pexels-photo-8217308.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/8217308/pexels-photo-8217308.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/11201380/pexels-photo-11201380.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/4295985/pexels-photo-4295985.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 59.99, oldPrice: 79.99, rating: 4.5, reviews: 120, badge: 'NEW', faved: false, safe: true,
    },
    {
      name: 'Tailored Blazer', brand: 'Elliott', category: 'Men',
      image: 'https://images.pexels.com/photos/16069735/pexels-photo-16069735.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/16069735/pexels-photo-16069735.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/30947677/pexels-photo-30947677.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/4082653/pexels-photo-4082653.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 149.99, rating: 4.7, reviews: 62, badge: 'HOT', faved: false, safe: true,
    },
    {
      name: 'Linen Summer Set', brand: 'Coastal', category: 'Men',
      image: 'https://images.pexels.com/photos/5149729/pexels-photo-5149729.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/5149729/pexels-photo-5149729.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/5029685/pexels-photo-5029685.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/18075374/pexels-photo-18075374.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 44.99, oldPrice: 55.00, rating: 4.1, reviews: 77, badge: 'SALE', faved: false, safe: true,
    },
    {
      name: 'Floral Wrap Dress', brand: 'Bloom', category: 'Women',
      image: 'https://images.pexels.com/photos/11189018/pexels-photo-11189018.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/11189018/pexels-photo-11189018.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/11189025/pexels-photo-11189025.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/33933602/pexels-photo-33933602.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 69.99, rating: 4.8, reviews: 210, badge: 'NEW', faved: false, safe: true,
    },
    {
      name: 'High-Waist Jeans', brand: 'Denim Co', category: 'Women',
      image: 'https://images.pexels.com/photos/6856273/pexels-photo-6856273.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/6856273/pexels-photo-6856273.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/16848895/pexels-photo-16848895.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/15114404/pexels-photo-15114404.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 74.99, oldPrice: 95.00, rating: 4.6, reviews: 155, badge: 'SALE', faved: false, safe: true,
    },
    {
      name: 'Cropped Knit Sweater', brand: 'LUXE', category: 'Women',
      image: 'https://images.pexels.com/photos/7585554/pexels-photo-7585554.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/7585554/pexels-photo-7585554.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/6253985/pexels-photo-6253985.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/5788200/pexels-photo-5788200.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 55.00, rating: 4.4, reviews: 88, faved: false, safe: true,
    },
    {
      name: 'Street Sneakers', brand: 'UrbanX', category: 'Shoes',
      image: 'https://images.pexels.com/photos/30547634/pexels-photo-30547634.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/30547634/pexels-photo-30547634.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/29521391/pexels-photo-29521391.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/11324527/pexels-photo-11324527.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 89.99, rating: 4.7, reviews: 80, faved: false, safe: false,
    },
    {
      name: 'White Leather Loafers', brand: 'Sole+', category: 'Shoes',
      image: 'https://images.pexels.com/photos/7413278/pexels-photo-7413278.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/7413278/pexels-photo-7413278.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/14584381/pexels-photo-14584381.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/26861954/pexels-photo-26861954.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 119.00, oldPrice: 145.00, rating: 4.5, reviews: 52, badge: 'SALE', faved: false, safe: true,
    },
    {
      name: 'Chelsea Boots', brand: 'Elliott', category: 'Shoes',
      image: 'https://images.pexels.com/photos/10939830/pexels-photo-10939830.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/10939830/pexels-photo-10939830.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/5424911/pexels-photo-5424911.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/8249427/pexels-photo-8249427.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 134.99, rating: 4.8, reviews: 92, badge: 'HOT', faved: false, safe: true,
    },
    {
      name: 'Platform Sandals', brand: 'LUXE', category: 'Shoes',
      image: 'https://images.pexels.com/photos/31450730/pexels-photo-31450730.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/31450730/pexels-photo-31450730.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/31450712/pexels-photo-31450712.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/26796157/pexels-photo-26796157.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 64.99, rating: 4.3, reviews: 67, badge: 'NEW', faved: false, safe: true,
    },
    {
      name: 'Running Sneakers Pro', brand: 'SwiftX', category: 'Shoes',
      image: 'https://images.pexels.com/photos/13525579/pexels-photo-13525579.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/13525579/pexels-photo-13525579.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/18066208/pexels-photo-18066208.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/29096401/pexels-photo-29096401.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 99.99, oldPrice: 129.99, rating: 4.6, reviews: 183, badge: 'SALE', faved: false, safe: true,
    },
    {
      name: 'Leather Tote Bag', brand: 'Elite', category: 'Bags',
      image: 'https://images.pexels.com/photos/35666033/pexels-photo-35666033.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/35666033/pexels-photo-35666033.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/10919291/pexels-photo-10919291.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/14455755/pexels-photo-14455755.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 120.00, oldPrice: 150.00, rating: 4.8, reviews: 64, badge: 'SALE', faved: false, safe: true,
    },
    {
      name: 'Mini Crossbody', brand: 'LUXE', category: 'Bags',
      image: 'https://images.pexels.com/photos/27204287/pexels-photo-27204287.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/27204287/pexels-photo-27204287.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/27204286/pexels-photo-27204286.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/11031126/pexels-photo-11031126.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 79.99, rating: 4.5, reviews: 118, badge: 'NEW', faved: false, safe: true,
    },
    {
      name: 'Canvas Backpack', brand: 'Roam', category: 'Bags',
      image: 'https://images.pexels.com/photos/15476999/pexels-photo-15476999.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/15476999/pexels-photo-15476999.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/2905238/pexels-photo-2905238.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/9630186/pexels-photo-9630186.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 55.00, rating: 4.2, reviews: 90, faved: false, safe: true,
    },
    {
      name: 'Velvet Evening Clutch', brand: 'Velour', category: 'Bags',
      image: 'https://images.pexels.com/photos/28387111/pexels-photo-28387111.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/28387111/pexels-photo-28387111.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/32498616/pexels-photo-32498616.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/31039968/pexels-photo-31039968.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 44.99, rating: 4.4, reviews: 51, faved: false, safe: true,
    },
    {
      name: 'Gold Chain Necklace', brand: 'Auric', category: 'Accessories',
      image: 'https://images.pexels.com/photos/37485333/pexels-photo-37485333.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/37485333/pexels-photo-37485333.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/13924051/pexels-photo-13924051.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/28939437/pexels-photo-28939437.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 34.99, rating: 4.6, reviews: 145, badge: 'HOT', faved: false, safe: true,
    },
    {
      name: 'Minimalist Watch', brand: 'LUXE', category: 'Accessories',
      image: 'https://images.pexels.com/photos/10658200/pexels-photo-10658200.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/10658200/pexels-photo-10658200.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/8045339/pexels-photo-8045339.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/5943780/pexels-photo-5943780.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 229.00, oldPrice: 279.00, rating: 4.9, reviews: 208, badge: 'SALE', faved: false, safe: true,
    },
    {
      name: 'Silk Scarf', brand: 'Bloom', category: 'Accessories',
      image: 'https://images.pexels.com/photos/35114782/pexels-photo-35114782.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/35114782/pexels-photo-35114782.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/35114784/pexels-photo-35114784.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/27408060/pexels-photo-27408060.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 29.99, rating: 4.3, reviews: 77, badge: 'NEW', faved: false, safe: true,
    },
    {
      name: 'Cashmere Turtleneck', brand: 'Elliott', category: 'Luxury',
      image: 'https://images.pexels.com/photos/5788141/pexels-photo-5788141.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/5788141/pexels-photo-5788141.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/5711472/pexels-photo-5711472.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/6630848/pexels-photo-6630848.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 299.00, oldPrice: 370.00, rating: 4.9, reviews: 36, badge: 'SALE', faved: false, safe: true,
    },
    {
      name: 'Python Leather Wallet', brand: 'Elite', category: 'Luxury',
      image: 'https://images.pexels.com/photos/33428337/pexels-photo-33428337.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/33428337/pexels-photo-33428337.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/4568373/pexels-photo-4568373.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/7085799/pexels-photo-7085799.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 189.00, rating: 4.7, reviews: 28, faved: false, safe: true,
    },
    {
      name: 'Graphic Tee Vol. 3', brand: 'UrbanX', category: 'Streetwear',
      image: 'https://images.pexels.com/photos/26797746/pexels-photo-26797746.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/26797746/pexels-photo-26797746.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/33232902/pexels-photo-33232902.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/27428300/pexels-photo-27428300.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 34.99, rating: 4.4, reviews: 197, badge: 'HOT', faved: false, safe: true,
    },
    {
      name: 'Puffer Vest', brand: 'LUXE', category: 'Streetwear',
      image: 'https://images.pexels.com/photos/20879187/pexels-photo-20879187.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/20879187/pexels-photo-20879187.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/30721267/pexels-photo-30721267.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/10140851/pexels-photo-10140851.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 89.00, rating: 4.3, reviews: 83, badge: 'NEW', faved: false, safe: true,
    },
    {
      name: 'Pro Running Shorts', brand: 'SwiftX', category: 'Sports',
      image: 'https://images.pexels.com/photos/31381383/pexels-photo-31381383.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/31381383/pexels-photo-31381383.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/9687789/pexels-photo-9687789.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/23371782/pexels-photo-23371782.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 39.99, rating: 4.4, reviews: 142, badge: 'NEW', faved: false, safe: true,
    },
    {
      name: 'Seamless Sports Bra', brand: 'ActiveX', category: 'Sports',
      image: 'https://images.pexels.com/photos/3768710/pexels-photo-3768710.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/3768710/pexels-photo-3768710.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/8483369/pexels-photo-8483369.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/3768139/pexels-photo-3768139.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 44.99, oldPrice: 55.00, rating: 4.6, reviews: 188, badge: 'SALE', faved: false, safe: true,
    },
    {
      name: 'Yoga Leggings', brand: 'Bloom', category: 'Sports',
      image: 'https://images.pexels.com/photos/6454205/pexels-photo-6454205.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/6454205/pexels-photo-6454205.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/4057532/pexels-photo-4057532.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/7879929/pexels-photo-7879929.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 59.99, rating: 4.7, reviews: 234, badge: 'HOT', faved: false, safe: true,
    },
    {
      name: 'Linen Beach Shirt', brand: 'Coastal', category: 'Summer',
      image: 'https://images.pexels.com/photos/18153495/pexels-photo-18153495.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/18153495/pexels-photo-18153495.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/5145182/pexels-photo-5145182.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/22441297/pexels-photo-22441297.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 39.99, rating: 4.2, reviews: 71, badge: 'NEW', faved: false, safe: true,
    },
    {
      name: 'Printed Swim Shorts', brand: 'Wave Co', category: 'Summer',
      image: 'https://images.pexels.com/photos/30594924/pexels-photo-30594924.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/30594924/pexels-photo-30594924.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/2370005/pexels-photo-2370005.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/28134950/pexels-photo-28134950.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 34.99, rating: 4.3, reviews: 58, faved: false, safe: true,
    },
    {
      name: 'Glow Serum Set', brand: 'Lume', category: 'Beauty',
      image: 'https://images.pexels.com/photos/16233812/pexels-photo-16233812.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/16233812/pexels-photo-16233812.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/4857810/pexels-photo-4857810.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/32282462/pexels-photo-32282462.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 49.99, rating: 4.7, reviews: 275, badge: 'HOT', faved: false, safe: true,
    },
    {
      name: 'Dino Print Tee', brand: 'Mini Co', category: 'Kids',
      image: 'https://images.pexels.com/photos/6261898/pexels-photo-6261898.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',
      images: [
        'https://images.pexels.com/photos/6261898/pexels-photo-6261898.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/8471820/pexels-photo-8471820.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
        'https://images.pexels.com/photos/9648783/pexels-photo-9648783.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      ],
      price: 19.99, rating: 4.5, reviews: 86, badge: 'NEW', faved: false, safe: true,
    },
  ];

  favourites = signal<Product[]>(JSON.parse(localStorage.getItem('luxe_favourites') ?? '[]'));

  cartItems = signal<CartItem[]>(JSON.parse(localStorage.getItem('luxe_cart') ?? '[]'));

  cartCount = computed(() => this.cartItems().length);
  favtCount = computed(() => this.favourites().length);

  lastOrderItems: CartItem[] = [];

  constructor() {
    // Clear legacy sample orders that had a hardcoded product (Nike Air Max Pulse)
    const stored: Order[] = JSON.parse(localStorage.getItem('luxe_orders') ?? '[]');
    if (stored.some(o => o.product?.name === 'Air Max Pulse')) {
      localStorage.removeItem('luxe_orders');
      this.orders = [];
    }
    // Restore user info from localStorage (fast, synchronous)
    const savedName  = localStorage.getItem('luxe-user-name');
    const savedEmail = localStorage.getItem('luxe-user-email');
    const savedPhoto = localStorage.getItem('luxe-user-photo');
    if (savedName)  this.userName  = savedName;
    // Empty string is a valid saved value (e.g. Facebook login with no
    // email) - distinguish "never saved" (null) from "saved as blank".
    if (savedEmail !== null) this.userEmail = savedEmail;
    if (savedPhoto) this.userPhoto = savedPhoto;

    // Also sync from Firebase auth state (handles page refresh / new tab)
    const firebaseApp = getApps().length ? getApps()[0] : initializeApp(environment.firebaseConfig);
    const auth = getAuth(firebaseApp);
    onAuthStateChanged(auth, (user) => {
      if (user) {
        if (user.displayName) { this.userName  = user.displayName; localStorage.setItem('luxe-user-name',  user.displayName); }
        // Some providers (e.g. Facebook) may not share an email - clear any
        // placeholder/stale email instead of leaving it on screen.
        this.userEmail = user.email ?? '';
        localStorage.setItem('luxe-user-email', this.userEmail);
        // Don't let the provider's photo overwrite a photo the user picked
        // themselves in-app - that choice should stick from now on.
        const hasCustomPhoto = localStorage.getItem('luxe-user-photo-custom') === '1';
        if (user.photoURL && !hasCustomPhoto) { this.userPhoto = user.photoURL; localStorage.setItem('luxe-user-photo', user.photoURL); }
      }
    });
  }

  saveCart()       { localStorage.setItem('luxe_cart',       JSON.stringify(this.cartItems()));  }
  saveFavourites() { localStorage.setItem('luxe_favourites', JSON.stringify(this.favourites())); }

  promoCodes: PromoCode[] = [
    { code: 'LUXE10',  discount: 0.10, message: '10% discount applied!' },
    { code: 'LUXE15',  discount: 0.15, message: '15% discount applied!' },
    { code: 'SILVER5', discount: 0.05, message: '5% Silver Member discount applied!' },
    { code: 'GOLD10',  discount: 0.10, message: '10% Gold Member discount applied!' },
    { code: 'PLAT15',  discount: 0.15, message: '15% Platinum Member discount applied!' },
  ];

  // Carries the applied promo from Checkout through to Payment so the discount stays in sync
  appliedPromo: PromoCode | null = null;

  checkoutSteps = ['Cart', 'Delivery', 'Payment'];
  selectedMethod = 1;

  addresses: Address[] = [];

  shippingMethods: ShippingMethod[] = [
    { name: 'Standard Shipping', sub: '3-5 business days', price: 0    },
    { name: 'Express Delivery',  sub: '1-2 business days', price: 4.99 },
    { name: 'Same Day Delivery', sub: 'Order by 12 PM',    price: 9.99 },
  ];

  orderId       = 'LX-8829104';
  orderDate     = 'Oct 24, 2023 · 02:45 PM';
  orderDelivery = 'Thursday, Oct 26';

  orderImages = [
    { img: 'https://images.pexels.com/photos/8217308/pexels-photo-8217308.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop',   alt: 'Hoodie'   },
    { img: 'https://images.pexels.com/photos/10658200/pexels-photo-10658200.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop', alt: 'Watch'    },
    { img: 'https://images.pexels.com/photos/30547634/pexels-photo-30547634.jpeg?auto=compress&cs=tinysrgb&w=400&h=320&fit=crop', alt: 'Sneakers' },
  ];

  orderExtraItems = 2;

  trackingNum   = 'FX-4421-9938-001';
  carrier       = 'FedEx Express';
  estimatedDate = 'Thursday, Oct 26';

  trackingSteps: TrackingStep[] = [
    { label: 'Order Placed',     sub: 'Oct 24 · 02:45 PM',  icon: 'bag-check-outline', done: true,  active: false },
    { label: 'Processing',       sub: 'Oct 24 · 04:10 PM',  icon: 'cog-outline',       done: true,  active: false },
    { label: 'Shipped',          sub: 'Oct 25 · 08:30 AM',  icon: 'car-outline',       done: true,  active: false },
    { label: 'Out for Delivery', sub: 'Today · In transit', icon: 'car-outline',       done: false, active: true  },
    { label: 'Delivered',        sub: 'Expected Oct 26',    icon: 'home-outline',      done: false, active: false },
  ];

  mapCoords: [number, number] = [40.7378, -73.9760];

  orders: Order[] = JSON.parse(localStorage.getItem('luxe_orders') ?? '[]');

  saveOrders() { localStorage.setItem('luxe_orders', JSON.stringify(this.orders)); }

  private addBusinessDays(date: Date, days: number): Date {
    const d = new Date(date);
    let added = 0;
    while (added < days) {
      d.setDate(d.getDate() + 1);
      const dow = d.getDay();
      if (dow !== 0 && dow !== 6) added++;
    }
    return d;
  }

  private fmtDate(d: Date): string {
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }

  // Live "Arrives ..." estimate for a shipping method, shown on its card and reused at order placement
  estimateDelivery(methodIndex: number): string {
    const now = new Date();
    if (methodIndex === 2) {
      return 'Today, ' + now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } else if (methodIndex === 1) {
      return this.fmtDate(this.addBusinessDays(now, 1)) + ' – ' + this.fmtDate(this.addBusinessDays(now, 2));
    } else {
      return this.fmtDate(this.addBusinessDays(now, 3)) + ' – ' + this.fmtDate(this.addBusinessDays(now, 5));
    }
  }

  placeOrder() {
    const purchaseTotal = this.cartItems().reduce((sum, i) => sum + i.price * i.qty, 0);
    this.earnPoints(purchaseTotal);

    const now      = new Date();
    const dateStr  = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const id       = 'LX-' + Math.floor(Math.random() * 9000000 + 1000000);
    this.orderId   = id;
    this.orderDate = dateStr;

    this.orderDelivery = this.estimateDelivery(this.selectedMethod);
    this.estimatedDate = this.orderDelivery;
    const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    this.trackingSteps[0].sub = dateStr + ' · ' + timeStr;
    this.trackingSteps[4].sub = 'Expected ' + this.orderDelivery;

    this.cartItems().forEach((item, i) => {
      this.orders.push({
        id: id + '-' + i,
        status: 'pending',
        date: dateStr,
        orderId: '#' + id,
        product: {
          name: item.name, brand: item.brand, image: item.image,
          price: item.price, oldPrice: item.oldPrice,
          rating: 0, reviews: 0, badge: item.badge, category: '',
        },
      });
    });

    this.saveOrders();

    this.lastOrderItems = [...this.cartItems()];
    this.cartItems.set([]);
    this.saveCart();
    this.favourites.set([]);
    this.saveFavourites();
    this.appliedPromo = null;
  }

  selectedProduct: Product | null = null;

  shoeDetail: ShoeDetail = {
    name:        'Velvet Echo Elite Sneaker',
    brand:       'LUXE',
    rating:      4.8,
    reviews:     248,
    price:       299.00,
    oldPrice:    450.00,
    discount:    33,
    description: 'Engineered for the modern connoisseur, the Velvet Echo Elite combines hand-stitched Italian leather with responsive sole technology.',
    images: [
      'https://images.pexels.com/photos/13525579/pexels-photo-13525579.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      'https://images.pexels.com/photos/18066208/pexels-photo-18066208.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
      'https://images.pexels.com/photos/29096401/pexels-photo-29096401.jpeg?auto=compress&cs=tinysrgb&w=800&h=960&fit=crop',
    ],
    colors: ['#0f172a', '#e5e5e5', '#b91c1c', '#d4a017'],
    sizes:  ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  };

  cancelReasons = [
    'Changed my mind',
    'Found a better price elsewhere',
    'Ordered by mistake',
    'Delivery is taking too long',
    'Product no longer needed',
    'Other',
  ];

  userName     = 'Sarah Jenkins';
  userEmail    = 'sarah.jenkins@luxe.com';
  userPhoto    = '';
  points:       number = parseInt(localStorage.getItem('luxe-points') ?? '0');
  totalSpent:   number = parseFloat(localStorage.getItem('luxe-total-spent') ?? '0');

  savePoints() {
    localStorage.setItem('luxe-points',      String(this.points));
    localStorage.setItem('luxe-total-spent', String(this.totalSpent));
  }

  // 10 points per $1 spent
  earnPoints(purchaseTotal: number): number {
    const earned = Math.floor(purchaseTotal * 10);
    this.points     += earned;
    this.totalSpent += purchaseTotal;
    this.savePoints();
    return earned;
  }

  get membershipTier(): 'Bronze' | 'Silver' | 'Gold' | 'Platinum' {
    if (this.points >= 10000) return 'Platinum';
    if (this.points >= 5000)  return 'Gold';
    if (this.points >= 1000)  return 'Silver';
    return 'Bronze';
  }

  get membershipPromoCode(): string {
    switch (this.membershipTier) {
      case 'Platinum': return 'PLAT15';
      case 'Gold':     return 'GOLD10';
      case 'Silver':   return 'SILVER5';
      default:         return '';
    }
  }

  get nextTierPoints(): number {
    if (this.points < 1000)  return 1000;
    if (this.points < 5000)  return 5000;
    if (this.points < 10000) return 10000;
    return 10000;
  }

  get tierProgress(): number {
    const prev = this.points < 1000 ? 0 : this.points < 5000 ? 1000 : this.points < 10000 ? 5000 : 10000;
    return Math.min(this.points - prev, this.nextTierPoints - prev);
  }

  get tierRange(): number {
    if (this.points < 1000)  return 1000;
    if (this.points < 5000)  return 4000;
    if (this.points < 10000) return 5000;
    return 10000;
  }

  get pointsTarget(): number { return this.nextTierPoints; }

  isAchievementUnlocked(index: number): boolean {
    const n = this.orders.length;
    switch (index) {
      case 0: return n >= 1;
      case 1: return n >= 5;
      case 2: return this.membershipTier === 'Gold' || this.membershipTier === 'Platinum';
      case 3: return false;
      case 4: return false;
      case 5: return this.userEmail !== 'sarah.jenkins@luxe.com';
      default: return false;
    }
  }

  achievements: Achievement[] = [
    { icon: 'trophy-outline',           label: 'First Purchase', color: '#f7b733' },
    { icon: 'flash-outline',            label: '5 Orders',       color: '#03363D' },
    { icon: 'diamond-outline',          label: 'Gold Member',    color: '#a855f7' },
    { icon: 'star-outline',             label: 'Top Reviewer',   color: '#06b6d4' },
    { icon: 'gift-outline',             label: 'Referral Pro',   color: '#10b981' },
    { icon: 'shield-checkmark-outline', label: 'Verified',       color: '#3b82f6' },
  ];
}
