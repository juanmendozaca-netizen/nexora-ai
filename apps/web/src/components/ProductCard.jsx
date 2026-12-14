import { Badge } from './Badge.jsx';
import { Button } from './Button.jsx';
import { ChatBubbleIcon } from './Icons.jsx';
import './components.css';

export function ProductCard({ product, onAskAssistant }) {
  const isLowStock = product.stock.toLowerCase().includes('últimas');

  return (
    <article className="nx-product-card">
      <div
        className="nx-product-card__visual"
        style={{ '--product-accent': product.accent }}
      >
        <Badge variant="neutral" className="nx-product-card__tag">
          {product.tag}
        </Badge>
        <div className="nx-product-card__monogram" aria-hidden="true">
          <span>{product.category.slice(0, 2).toUpperCase()}</span>
        </div>
        <span className="nx-product-card__category">{product.category}</span>
      </div>

      <div className="nx-product-card__body">
        <div className="nx-product-card__header">
          <h3 className="nx-product-card__title">{product.name}</h3>
          <span className="nx-product-card__price">
            ${product.price.toFixed(2)}
          </span>
        </div>

        <p className="nx-product-card__desc">{product.shortDescription}</p>
        <p className="nx-product-card__specs">{product.specs}</p>

        <div className="nx-product-card__footer">
          <Badge variant={isLowStock ? 'warning' : 'success'}>
            {product.stock}
          </Badge>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onAskAssistant(product)}
          >
            <ChatBubbleIcon size={14} />
            Consultar con IA
          </Button>
        </div>
      </div>
    </article>
  );
}
