import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Search, User, Users, ExternalLink, MapPin, Building, Calendar, Star, GitFork, X, Loader2 } from 'lucide-react';

// Custom hooks
const useDebounce = (value, delay) => {
  const [debouncedValue, setDebouncedValue] = useState(value);
  
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    
    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);
  
  return debouncedValue;
};

const useLocalStorage = (key, initialValue) => {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      // Note: localStorage is not available in Claude artifacts, so we'll use memory storage
      return initialValue;
    } catch (error) {
      console.error(`Error reading localStorage key "${key}":`, error);
      return initialValue;
    }
  });
  
  const setValue = useCallback((value) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      // Note: localStorage is not available in Claude artifacts
    } catch (error) {
      console.error(`Error setting localStorage key "${key}":`, error);
    }
  }, [key, storedValue]);
  
  return [storedValue, setValue];
};

const useGitHubAPI = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  
  const fetchUsers = useCallback(async (query, pageNum = 1, append = false) => {
    setLoading(true);
    setError(null);
    
    try {
      const url = query.trim()
        ? `https://api.github.com/search/users?q=${encodeURIComponent(query)}&page=${pageNum}&per_page=30`
        : `https://api.github.com/search/users?q=followers:>1000&sort=followers&order=desc&page=${pageNum}&per_page=30`;
        
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Error: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (append) {
        setUsers(prev => [...prev, ...data.items]);
      } else {
        setUsers(data.items);
        setPage(pageNum);
      }
      
      setHasMore(data.items.length === 30 && data.total_count > pageNum * 30);
    } catch (err) {
      setError(err.message);
      if (!append) {
        setUsers([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);
  
  const fetchUserDetails = useCallback(async (username) => {
    try {
      const response = await fetch(`https://api.github.com/users/${username}`);
      
      if (!response.ok) {
        throw new Error(`Error: ${response.status} ${response.statusText}`);
      }
      
      return await response.json();
    } catch (err) {
      console.error('Failed to fetch user details:', err);
      throw err;
    }
  }, []);
  
  const loadMore = useCallback((query) => {
    if (!loading && hasMore) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchUsers(query, nextPage, true);
    }
  }, [loading, hasMore, page, fetchUsers]);
  
  return {
    users,
    loading,
    error,
    hasMore,
    fetchUsers,
    fetchUserDetails,
    loadMore
  };
};

const useInfiniteScroll = (callback, hasMore, loading) => {
  useEffect(() => {
    const handleScroll = () => {
      if (
        window.innerHeight + document.documentElement.scrollTop >=
        document.documentElement.offsetHeight - 1000 &&
        hasMore &&
        !loading
      ) {
        callback();
      }
    };
    
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [callback, hasMore, loading]);
};

// Components
const ErrorMessage = React.memo(({ message }) => (
  <div style={{
    backgroundColor: '#FEE2E2',
    border: '1px solid #FECACA',
    color: '#DC2626',
    padding: '12px',
    borderRadius: '8px',
    margin: '16px 0'
  }}>
    {message}
  </div>
));

const LoadingSpinner = React.memo(({ text = "Loading..." }) => (
  <div style={{
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
    gap: '8px'
  }}>
    <Loader2 style={{ width: '20px', height: '20px', animation: 'spin 1s linear infinite' }} />
    <span style={{ color: '#6B7280' }}>{text}</span>
  </div>
));

const UserList = React.memo(({ users }) => {
  const memoizedUsers = useMemo(() => users, [users]);
  
  if (memoizedUsers.length === 0) {
    return (
      <div style={{
        textAlign: 'center',
        padding: '40px 20px',
        color: '#6B7280'
      }}>
        <Users style={{ width: '48px', height: '48px', margin: '0 auto 16px', opacity: 0.5 }} />
        <p style={{ fontSize: '18px', fontWeight: '600', margin: '0 0 8px' }}>No users found</p>
        <p style={{ margin: '0' }}>Try searching for a different username</p>
      </div>
    );
  }
  
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
      gap: '16px',
      padding: '16px 0'
    }}>
      {memoizedUsers.map((user) => (
        <UserCard
          key={`${user.id}-${user.login}`}
          user={user}
        />
      ))}
    </div>
  );
});

const UserCard = React.memo(({ user }) => {
  const [isHovered, setIsHovered] = useState(false);
  
  return (
    <div 
      style={{
        backgroundColor: 'white',
        border: '1px solid #E5E7EB',
        borderRadius: '12px',
        padding: '16px',
        transition: 'all 0.2s ease',
        transform: isHovered ? 'translateY(-2px)' : 'translateY(0)',
        boxShadow: isHovered 
          ? '0 10px 25px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)'
          : '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
        cursor: 'pointer'
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={() => window.open(user.html_url, '_blank')}
    >
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        marginBottom: '12px'
      }}>
        <img
          src={user.avatar_url}
          alt={user.login}
          style={{
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            border: '2px solid #E5E7EB'
          }}
          onError={(e) => {
            e.target.src = `https://github.com/identicons/${user.login}.png`;
          }}
        />
        <div style={{ flex: 1 }}>
          <h3 style={{
            margin: '0 0 4px',
            fontSize: '16px',
            fontWeight: '600',
            color: '#111827'
          }}>
            {user.login}
          </h3>
          <p style={{
            margin: '0',
            fontSize: '12px',
            color: '#6B7280'
          }}>
            ID: {user.id}
          </p>
        </div>
        <ExternalLink style={{ width: '20px', height: '20px', color: '#9CA3AF' }} />
      </div>
      
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <span style={{
          backgroundColor: user.type === 'User' ? '#DBEAFE' : '#F3E8FF',
          color: user.type === 'User' ? '#1E40AF' : '#7C3AED',
          padding: '4px 8px',
          borderRadius: '12px',
          fontSize: '12px',
          fontWeight: '500'
        }}>
          {user.type}
        </span>
        <span style={{
          fontSize: '12px',
          color: '#6B7280',
          fontWeight: '500'
        }}>
          Score: {Math.round((user.score || 0) * 100) / 100}
        </span>
      </div>
    </div>
  );
});

const SearchInput = React.memo(({ value, onChange, loading }) => {
  return (
    <div style={{ marginBottom: '20px' }}>
      <div style={{ position: 'relative' }}>
        <Search style={{
          position: 'absolute',
          left: '12px',
          top: '50%',
          transform: 'translateY(-50%)',
          width: '20px',
          height: '20px',
          color: '#9CA3AF'
        }} />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Search GitHub users..."
          style={{
            width: '100%',
            padding: '12px 12px 12px 44px',
            border: '2px solid #D1D5DB',
            borderRadius: '12px',
            fontSize: '16px',
            outline: 'none',
            transition: 'all 0.2s ease',
            boxSizing: 'border-box'
          }}
          onFocus={(e) => {
            e.target.style.borderColor = '#3B82F6';
            e.target.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.1)';
          }}
          onBlur={(e) => {
            e.target.style.borderColor = '#D1D5DB';
            e.target.style.boxShadow = 'none';
          }}
        />
        {loading && (
          <Loader2 style={{
            position: 'absolute',
            right: '12px',
            top: '50%',
            transform: 'translateY(-50%)',
            width: '20px',
            height: '20px',
            color: '#3B82F6',
            animation: 'spin 1s linear infinite'
          }} />
        )}
      </div>
      <style>{`
        @keyframes spin {
          from { transform: translateY(-50%) rotate(0deg); }
          to { transform: translateY(-50%) rotate(360deg); }
        }
      `}</style>
    </div>
  );
});

const App = () => {
  const [searchQuery, setSearchQuery] = useLocalStorage('search-query', '');
  const [initialLoaded, setInitialLoaded] = useState(false);
  
  const debouncedSearchQuery = useDebounce(searchQuery, 500);
  const { users, loading, error, hasMore, fetchUsers, fetchUserDetails, loadMore } = useGitHubAPI();
  
  useEffect(() => {
    fetchUsers(debouncedSearchQuery);
    if (!initialLoaded) {
      setInitialLoaded(true);
    }
  }, [debouncedSearchQuery, fetchUsers, initialLoaded]);
  
  useInfiniteScroll(
    useCallback(() => loadMore(debouncedSearchQuery), [loadMore, debouncedSearchQuery]),
    hasMore,
    loading
  );
  
  if (loading && !initialLoaded && users.length === 0) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#F9FAFB'
      }}>
        <LoadingSpinner text="Loading GitHub users..." />
      </div>
    );
  }
  
  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#F9FAFB'
    }}>
      <div style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '20px'
      }}>
        {/* Header */}
        <div style={{
          textAlign: 'center',
          marginBottom: '32px'
        }}>
          <h1 style={{
            fontSize: '32px',
            fontWeight: '700',
            color: '#111827',
            margin: '0 0 8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px'
          }}>
            <User style={{ width: '32px', height: '32px' }} />
            GitHub User Search
          </h1>
          <p style={{
            color: '#6B7280',
            fontSize: '16px',
            margin: '0'
          }}>
            Discover and explore GitHub users with infinite scroll
          </p>
        </div>
        
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          loading={loading && users.length === 0}
        />
        
        {error && <ErrorMessage message={error} />}
        
        {!initialLoaded && !debouncedSearchQuery.trim() ? (
          <LoadingSpinner text="Loading popular users..." />
        ) : (
          <>
            <UserList users={users} />
            
            {loading && users.length > 0 && (
              <LoadingSpinner text="Loading more users..." />
            )}
            
            {!hasMore && users.length > 0 && (
              <div style={{
                textAlign: 'center',
                padding: '40px 20px',
                fontSize: '16px',
                color: '#6B7280',
                backgroundColor: 'white',
                borderRadius: '12px',
                border: '1px solid #E5E7EB',
                marginTop: '20px'
              }}>
                🎉 You've reached the end! No more users to load.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default App;