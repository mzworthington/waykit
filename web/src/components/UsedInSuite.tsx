import type { ProductSuite } from '../used-in/suiteFacts';

type Props = {
  products: readonly ProductSuite[];
};

export function UsedInSuite({ products }: Props) {
  return (
    <div className="docs-prose used-in-suite">
      {products.map((product) => (
        <section key={product.repo} aria-label={product.name}>
          <h3>{product.name}</h3>
          {product.gapText ? (
            <p>{product.gapText}</p>
          ) : (
            <ul>
              {product.facts.map((fact) => (
                <li key={fact.id}>{fact.text}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
