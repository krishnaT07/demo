

export type User = {
  id: string;
  name: string;
  avatarUrl: string;
  role: 'client' | 'freelancer';
  memberSince: string;
  location: string;
};

export type Review = {
  id: string;
  author: Pick<User, 'id' | 'name' | 'avatarUrl'>;
  rating: number;
  comment: string;
  createdAt: string;
};

export type Gig = {
  id: string;
  title: string;
  description: string;
  category: string;
  price: number;
  deliveryTime: number; // in days
  imageUrl: string;
  images: string[];
  freelancer: Pick<User, 'id' | 'name' | 'avatarUrl'>;
  rating: number;
  totalReviews: number;
  reviews: Review[];
  tags: string[];
};

export type Order = {
    id: string;
    gig: Pick<Gig, 'id' | 'title' | 'price' | 'imageUrl' | 'freelancer'>;
    client: Pick<User, 'id' | 'name'>;
    status: 'Pending' | 'In Progress' | 'Delivered' | 'Completed' | 'Cancelled';
    orderDate: string;
    deliveryDate?: string;
}

export type Message = {
    id: string;
    senderId: string;
    text: string;
    timestamp: Date;
}

export type Conversation = {
    id: string;
    participants: Pick<User, 'id' | 'name' | 'avatarUrl' | 'role'>[];
    messages: Message[];
    lastMessage: {
        text: string;
        timestamp: string;
    };
    unreadCount: number;
}
