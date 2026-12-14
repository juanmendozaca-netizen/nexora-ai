import { useMemo, useState } from 'react';
import { Badge } from '../components/Badge.jsx';
import { SparklesIcon } from '../components/Icons.jsx';
import { ProductCard } from '../components/ProductCard.jsx';
import { StoreHeader } from '../components/StoreHeader.jsx';
import { ChatPanel } from '../features/chat/ChatPanel.jsx';
import { useChat } from '../hooks/useChat.js';
import {
  STORE_CATEGORIES,
  STORE_HIGHLIGHTS,
  STORE_PRODUCTS,
} from '../services/storeCatalog.js';
import './StorefrontPage.css';

export function StorefrontPage() {
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [isMobileChatOpen, setIsMobileChatOpen] = useState(false);

  const {
    customerId,
    messages,
    isLoading,
    isHydrating,
    error,
    selectCustomer,
    sendMessage,
    clearConversation,
  } = useChat();

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'Todos') {
      return STORE_PRODUCTS;
    }
    return STORE_PRODUCTS.filter(
      (product) => product.category === selectedCategory,
    );
  }, [selectedCategory]);

  const handleAskAboutProduct = (product) => {
    setIsMobileChatOpen(true);
    sendMessage(`Hola, quiero más información sobre ${product.name}.`);
  };

  return (
    <div className="nx-layout">
      <div className="nx-storefront">
        <StoreHeader
          onOpenChat={() => setIsMobileChatOpen(true)}
          messageCount={messages.length}
        />

        <main className="nx-storefront__main">
          <section className="nx-hero">
            <Badge variant="accent">Atención al cliente potenciada con IA</Badge>
            <h1 className="nx-hero__title">
              Tecnología diseñada para tu día a día, con soporte inmediato 24/7
            </h1>
            <p className="nx-hero__subtitle">
              Explora nuestro catálogo ficticio de demostración y prueba el
              asistente virtual de <strong>NEXORA AI</strong> para resolver
              dudas de productos, envíos, devoluciones o pedidos.
            </p>
          </section>

          <section className="nx-highlights" aria-label="Beneficios de la tienda">
            {STORE_HIGHLIGHTS.map((item) => (
              <div key={item.title} className="nx-highlight-card">
                <h2 className="nx-highlight-card__title">{item.title}</h2>
                <p className="nx-highlight-card__desc">{item.description}</p>
              </div>
            ))}
          </section>

          <section className="nx-catalog" aria-label="Catálogo de productos">
            <div className="nx-catalog__header">
              <div>
                <h2 className="nx-catalog__title">Catálogo destacado</h2>
                <p className="nx-catalog__count">
                  {filteredProducts.length}{' '}
                  {filteredProducts.length === 1 ? 'producto' : 'productos'}
                </p>
              </div>

              <div
                className="nx-category-filters"
                role="tablist"
                aria-label="Filtrar productos por categoría"
              >
                {STORE_CATEGORIES.map((category) => {
                  const isActive = category === selectedCategory;
                  return (
                    <button
                      key={category}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`nx-category-pill ${isActive ? 'nx-category-pill--active' : ''}`}
                      onClick={() => setSelectedCategory(category)}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="nx-product-grid">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAskAssistant={handleAskAboutProduct}
                />
              ))}
            </div>
          </section>
        </main>
      </div>

      {isMobileChatOpen && (
        <div
          className="nx-chat-backdrop"
          onClick={() => setIsMobileChatOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`nx-chat-sidebar ${isMobileChatOpen ? 'nx-chat-sidebar--open' : ''}`}
      >
        <ChatPanel
          messages={messages}
          isLoading={isLoading}
          isHydrating={isHydrating}
          error={error}
          customerId={customerId}
          onSelectCustomer={selectCustomer}
          onSendMessage={sendMessage}
          onClearConversation={clearConversation}
          onCloseMobile={() => setIsMobileChatOpen(false)}
        />
      </aside>

      {!isMobileChatOpen && (
        <button
          type="button"
          className="nx-mobile-fab"
          onClick={() => setIsMobileChatOpen(true)}
          aria-label="Abrir asistente virtual NEXORA AI"
        >
          <SparklesIcon size={20} />
          <span>Asistente IA</span>
        </button>
      )}
    </div>
  );
}
