
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, Order, ShakeRecipe, OrderStatus } from '../types';
import { MACHINES } from '../constants';

interface AppContextType {
  user: User | null;
  login: (email: string) => Promise<void>;
  signup: (userData: Partial<User>) => Promise<void>;
  logout: () => void;
  deleteUser: () => void;
  updateWallet: (amount: number) => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<void>;
  orders: Order[];
  createOrder: (machineId: string, shake: ShakeRecipe, amount: number) => Promise<string>;
  deleteOrder: (orderId: string) => Promise<void>;
  getOrder: (id: string) => Order | undefined;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// Initial Energy State
const DEFAULT_ENERGY = 40;

const DUMMY_USER: User = {
  id: 'u1',
  name: 'Alex "The Beast" Johnson',
  email: 'alex@example.com',
  phone: '+91 98765 43210',
  walletBalance: 450,
  fitnessGoal: 'Bulking',
  streak: 5,
  lastStreakDate: new Date(Date.now() - 86400000).toISOString(), // Yesterday
  energyScore: 65,
  preferences: { proteinType: 'Whey' },
};

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);

  // Load from local storage
  useEffect(() => {
    const storedUser = localStorage.getItem('energize_user');
    const storedOrders = localStorage.getItem('energize_orders');
    
    if (storedUser) {
        const parsedUser = JSON.parse(storedUser);
        // Energy Decay Logic: If > 24h since login, drop energy to default
        // In a real app, this would be server-side or more complex
        setUser(parsedUser);
    }
    if (storedOrders) setOrders(JSON.parse(storedOrders));
  }, []);

  const saveUser = (u: User | null) => {
    setUser(u);
    if (u) localStorage.setItem('energize_user', JSON.stringify(u));
    else localStorage.removeItem('energize_user');
  };

  const saveOrders = (o: Order[]) => {
    setOrders(o);
    localStorage.setItem('energize_orders', JSON.stringify(o));
  };

  const login = async (email: string) => {
    await new Promise(r => setTimeout(r, 800)); 
    // If mocking, we just use dummy user but update email
    const loggedInUser = { ...DUMMY_USER, email };
    saveUser(loggedInUser);
  };

  const signup = async (userData: Partial<User>) => {
    await new Promise(r => setTimeout(r, 800));
    const newUser: User = {
        id: `u_${Date.now()}`,
        name: userData.name || 'New Athlete',
        email: userData.email || '',
        phone: userData.phone || '',
        walletBalance: 100, // Sign up bonus
        fitnessGoal: 'Fitness',
        streak: 1,
        energyScore: DEFAULT_ENERGY,
        lastStreakDate: new Date().toISOString(),
        preferences: { proteinType: 'Whey' },
        ...userData
    } as User;
    saveUser(newUser);
  };

  const logout = () => {
    saveUser(null);
  };

  const deleteUser = () => {
    saveUser(null);
    setOrders([]);
    localStorage.removeItem('energize_orders');
  };

  const updateWallet = async (amount: number) => {
    if (user) {
      await new Promise(r => setTimeout(r, 500));
      const updatedUser = { ...user, walletBalance: user.walletBalance + amount };
      saveUser(updatedUser);
    }
  };

  const updateProfile = async (data: Partial<User>) => {
      if(user) {
          await new Promise(r => setTimeout(r, 500));
          const updatedUser = { ...user, ...data };
          saveUser(updatedUser);
      }
  }

  // --- CORE GAME LOOP LOGIC ---
  const calculateStreakAndEnergy = (currentUser: User): User => {
      const now = new Date();
      const last = currentUser.lastStreakDate ? new Date(currentUser.lastStreakDate) : new Date(0);
      
      const isSameDay = now.toDateString() === last.toDateString();
      const isYesterday = new Date(now.getTime() - 86400000).toDateString() === last.toDateString();
      
      let newStreak = currentUser.streak;
      if (!isSameDay) {
          if (isYesterday) newStreak += 1;
          else newStreak = 1; // Reset if missed a day
      }

      // Energy Boost cap at 100
      let newEnergy = Math.min(currentUser.energyScore + 20, 100);

      return {
          ...currentUser,
          streak: newStreak,
          energyScore: newEnergy,
          lastStreakDate: now.toISOString()
      };
  };

  const createOrder = async (machineId: string, shake: ShakeRecipe, amount: number): Promise<string> => {
    return new Promise((resolve, reject) => {
        if (!user) return reject('Not logged in');
        if (user.walletBalance < amount) return reject('Insufficient funds');
        
        // 1. Deduct Balance
        let updatedUser = { ...user, walletBalance: user.walletBalance - amount };
        
        // 2. Create Order
        const newOrder: Order = {
            id: `ord_${Date.now()}`,
            date: new Date().toISOString(),
            machineId,
            machineName: MACHINES.find(m => m.id === machineId)?.name || 'Unknown Machine',
            shake,
            totalAmount: amount,
            status: OrderStatus.PENDING
        };

        const newOrders = [newOrder, ...orders];
        saveOrders(newOrders);
        saveUser(updatedUser); // Save balance update first

        // 3. Simulate Lifecycle
        setTimeout(() => updateOrderStatus(newOrder.id, OrderStatus.PAID), 1500);
        setTimeout(() => updateOrderStatus(newOrder.id, OrderStatus.DISPENSING), 3500);
        
        setTimeout(() => {
            // 4. On Completion: Apply Energy & Streak Logic
            updateOrderStatus(newOrder.id, OrderStatus.COMPLETED);
            
            // We need to fetch latest user state to ensure we don't overwrite if something changed in 8s
            // (In a real app, this is backend logic. Here we use the ref from closure but be careful)
            setUser(prev => {
                if(!prev) return null;
                const gamifiedUser = calculateStreakAndEnergy(prev);
                localStorage.setItem('energize_user', JSON.stringify(gamifiedUser));
                return gamifiedUser;
            });

        }, 8000);

        resolve(newOrder.id);
    });
  };

  const deleteOrder = async (orderId: string) => {
      const newOrders = orders.filter(o => o.id !== orderId);
      saveOrders(newOrders);
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
      setOrders(prev => {
          const updated = prev.map(o => o.id === orderId ? { ...o, status } : o);
          localStorage.setItem('energize_orders', JSON.stringify(updated));
          return updated;
      });
  };

  const getOrder = (id: string) => orders.find(o => o.id === id);

  return (
    <AppContext.Provider value={{ user, login, signup, logout, deleteUser, updateWallet, updateProfile, orders, createOrder, deleteOrder, getOrder }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
};
