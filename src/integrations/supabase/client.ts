import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const realSupabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
  }
});

// Mock database storage helper
const getMockData = (key: string, defaultVal: any) => {
  const data = localStorage.getItem(`mock_db_${key}`);
  if (!data) {
    localStorage.setItem(`mock_db_${key}`, JSON.stringify(defaultVal));
    return defaultVal;
  }
  return JSON.parse(data);
};

const setMockData = (key: string, data: any) => {
  localStorage.setItem(`mock_db_${key}`, JSON.stringify(data));
};

// Initial mock data seeds
const initialCategories = [
  { id: 'cat-red-team', name: 'Red Team', slug: 'red-team', icon: 'Crosshair' },
  { id: 'cat-android', name: 'Android Security', slug: 'android', icon: 'Smartphone' },
  { id: 'cat-windows', name: 'Windows Security', slug: 'windows', icon: 'Monitor' },
  { id: 'cat-linux', name: 'Linux Security', slug: 'linux', icon: 'Terminal' },
  { id: 'cat-iot', name: 'IoT Security', slug: 'iot', icon: 'Cpu' },
  { id: 'cat-cloud', name: 'Cloud Security', slug: 'cloud', icon: 'Cloud' },
  { id: 'cat-web', name: 'Web Security', slug: 'web-security', icon: 'Globe' },
  { id: 'cat-network', name: 'Network Security', slug: 'network', icon: 'Network' },
];

const initialModules = [
  {
    id: 'mod-1',
    title: 'Introduction to Red Teaming',
    slug: 'intro-to-red-teaming',
    description: 'Learn the fundamentals of red teaming, adversary emulation, and network penetration testing methodologies.',
    content: `# Introduction to Red Teaming\n\nWelcome to the Red Team course. In this module, you will learn:\n- Cyber Kill Chain & MITRE ATT&CK framework\n- Reconnaissance techniques\n- Weaponization and delivery\n\n## Adversary Emulation\nAdversary emulation is a type of red team engagement that mimics a specific cyber threat actor's techniques.`,
    difficulty: 'easy',
    category_id: 'cat-red-team',
    tags: ['recon', 'methodology', 'red-team'],
    is_free: true,
    is_published: true,
    sort_order: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'mod-2',
    title: 'Android Reverse Engineering & Malware Analysis',
    slug: 'android-reverse-engineering',
    description: 'Decompile, analyze, and reverse engineer Android applications (APKs) to identify vulnerabilities and malware behavior.',
    content: `# Android Reverse Engineering\n\nAndroid applications are packaged as APKs. To reverse engineer them, we use tools like:\n- **apktool**: Decompiles resources and Smali code\n- **jadx**: Decompiles Dalvik bytecode to Java\n- **Frida**: Dynamic instrumentation toolkit\n\n## Analyzing Smali Code\nSmali is an assembler/disassembler for the dex format used by Dalvik.`,
    difficulty: 'medium',
    category_id: 'cat-android',
    tags: ['reverse-engineering', 'android', 'malware'],
    is_free: false,
    is_published: true,
    sort_order: 2,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'mod-3',
    title: 'Active Directory Attacks & Defense',
    slug: 'active-directory-exploitation',
    description: 'Master advanced Windows Active Directory exploitation techniques including Kerberoasting, AS-REP roasting, and Golden Ticket attacks.',
    content: `# Active Directory Exploitation\n\nActive Directory is the cornerstone of corporate network security. This module covers:\n- Domain Enumeration using BloodHound\n- Kerberoasting\n- Pass-the-Hash and Pass-the-Ticket\n- Golden and Silver Tickets\n\n## Kerberoasting\nKerberoasting targets Active Directory service accounts to crack their passwords offline.`,
    difficulty: 'hard',
    category_id: 'cat-windows',
    tags: ['active-directory', 'windows', 'kerberoasting'],
    is_free: false,
    is_published: true,
    sort_order: 3,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }
];

class MockQueryBuilder {
  private table: string;
  private data: any[];

  constructor(table: string) {
    this.table = table;
    if (table === 'categories') {
      this.data = getMockData('categories', initialCategories);
    } else if (table === 'modules') {
      this.data = getMockData('modules', initialModules);
    } else if (table === 'module_progress') {
      this.data = getMockData('module_progress', []);
    } else if (table === 'module_comments') {
      this.data = getMockData('module_comments', []);
    } else if (table === 'profiles') {
      this.data = getMockData('profiles', [
        { id: '1', user_id: 'mock-user-id', full_name: 'Malforge Admin', avatar_url: null, is_approved: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }
      ]);
    } else if (table === 'user_roles') {
      this.data = getMockData('user_roles', [
        { id: '1', user_id: 'mock-user-id', role: 'admin', created_at: new Date().toISOString() }
      ]);
    } else if (table === 'category_access') {
      this.data = getMockData('category_access', initialCategories.map(c => ({
        id: `access-${c.id}`,
        user_id: 'mock-user-id',
        category_id: c.id,
        granted_at: new Date().toISOString(),
        expires_at: null
      })));
    } else if (table === 'access_requests') {
      this.data = getMockData('access_requests', []);
    } else if (table === 'contact_submissions') {
      this.data = getMockData('contact_submissions', []);
    } else if (table === 'activity_logs') {
      this.data = getMockData('activity_logs', []);
    } else {
      this.data = [];
    }
  }

  then(onfulfilled?: (value: any) => any, onrejected?: (reason: any) => any) {
    return Promise.resolve({ data: this.data, error: null }).then(onfulfilled, onrejected);
  }

  select(columns: string = '*') {
    if (this.table === 'modules' && columns.includes('categories(')) {
      const categories = getMockData('categories', initialCategories);
      this.data = this.data.map(m => {
        const cat = categories.find((c: any) => c.id === m.category_id);
        return {
          ...m,
          categories: cat ? { name: cat.name } : null
        };
      });
    }
    if (this.table === 'category_access' && columns.includes('categories(')) {
      const categories = getMockData('categories', initialCategories);
      this.data = this.data.map(ca => {
        const cat = categories.find((c: any) => c.id === ca.category_id);
        return {
          ...ca,
          categories: cat ? { id: cat.id, name: cat.name } : null
        };
      });
    }
    return this;
  }

  eq(column: string, value: any) {
    if (column === 'slug') {
      this.data = this.data.filter(x => x.slug === value);
    } else if (column === 'user_id') {
      this.data = this.data.filter(x => x.user_id === value || x.user_id === 'mock-user-id');
    } else if (column === 'module_id') {
      this.data = this.data.filter(x => x.module_id === value);
    } else if (column === 'category_id') {
      this.data = this.data.filter(x => x.category_id === value);
    } else if (column === 'is_published') {
      this.data = this.data.filter(x => x.is_published === value);
    } else if (column === 'is_free') {
      this.data = this.data.filter(x => x.is_free === value);
    }
    return this;
  }

  in(column: string, values: any[]) {
    if (column === 'category_id') {
      this.data = this.data.filter(x => values.includes(x.category_id));
    }
    return this;
  }

  order(column: string, { ascending = true } = {}) {
    this.data.sort((a, b) => {
      if (a[column] < b[column]) return ascending ? -1 : 1;
      if (a[column] > b[column]) return ascending ? 1 : -1;
      return 0;
    });
    return this;
  }

  single() {
    const item = this.data[0] || null;
    return {
      then: (onfulfilled?: (value: any) => any) => {
        return Promise.resolve({ data: item, error: item ? null : { message: 'Not found' } }).then(onfulfilled);
      }
    };
  }

  maybeSingle() {
    const item = this.data[0] || null;
    return {
      then: (onfulfilled?: (value: any) => any) => {
        return Promise.resolve({ data: item, error: null }).then(onfulfilled);
      }
    };
  }

  insert(values: any | any[]) {
    const newItems = Array.isArray(values) ? values : [values];
    const itemsWithIds = newItems.map(item => ({
      id: Math.random().toString(36).substring(7),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      user_id: 'mock-user-id',
      ...item
    }));
    
    const allItems = getMockData(this.table, []);
    const updatedAll = [...allItems, ...itemsWithIds];
    setMockData(this.table, updatedAll);
    this.data = itemsWithIds;

    return {
      select: () => ({
        single: () => ({
          then: (onfulfilled?: (value: any) => any) => {
            return Promise.resolve({ data: itemsWithIds[0], error: null }).then(onfulfilled);
          }
        }),
        then: (onfulfilled?: (value: any) => any) => {
          return Promise.resolve({ data: itemsWithIds, error: null }).then(onfulfilled);
        }
      }),
      then: (onfulfilled?: (value: any) => any) => {
        return Promise.resolve({ data: itemsWithIds, error: null }).then(onfulfilled);
      }
    };
  }

  update(values: any) {
    return {
      eq: (column: string, value: any) => {
        const allItems = getMockData(this.table, []);
        const updated = allItems.map((item: any) => {
          if (item[column] === value) {
            return { ...item, ...values, updated_at: new Date().toISOString() };
          }
          return item;
        });
        setMockData(this.table, updated);
        this.data = updated.filter((item: any) => item[column] === value);
        return {
          then: (onfulfilled?: (value: any) => any) => {
            return Promise.resolve({ data: this.data, error: null }).then(onfulfilled);
          }
        };
      }
    };
  }

  upsert(values: any) {
    const allItems = getMockData(this.table, []);
    const valueArr = Array.isArray(values) ? values : [values];
    
    valueArr.forEach(val => {
      const idx = allItems.findIndex((item: any) => 
        (val.id && item.id === val.id) || 
        (val.module_id && val.user_id && item.module_id === val.module_id && item.user_id === val.user_id)
      );
      if (idx > -1) {
        allItems[idx] = { ...allItems[idx], ...val, updated_at: new Date().toISOString() };
      } else {
        allItems.push({
          id: Math.random().toString(36).substring(7),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          user_id: 'mock-user-id',
          ...val
        });
      }
    });

    setMockData(this.table, allItems);
    this.data = valueArr;

    return {
      then: (onfulfilled?: (value: any) => any) => {
        return Promise.resolve({ data: valueArr, error: null }).then(onfulfilled);
      }
    };
  }
}

export const supabase = new Proxy(realSupabase, {
  get(target, prop, receiver) {
    if (localStorage.getItem('mock_user') === 'true') {
      if (prop === 'from') {
        return (table: string) => new MockQueryBuilder(table);
      }
      if (prop === 'auth') {
        return {
          getSession: () => Promise.resolve({ data: { session: null }, error: null }),
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
          signOut: () => {
            localStorage.removeItem('mock_user');
            window.location.href = '/auth';
            return Promise.resolve({ error: null });
          }
        };
      }
    }
    return Reflect.get(target, prop, receiver);
  }
}) as any;