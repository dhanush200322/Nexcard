import { fireEvent, render, screen } from '@testing-library/react';
import {
  Badge,
  Button,
  Card,
  Drawer,
  FallbackImage,
  Input,
  Modal,
  Pagination,
  RatingSummary,
  Select,
} from './index';

describe('NexCart UI Primitives (Step 1)', () => {
  it('renders Button loading and disabled states cleanly', () => {
    const onClick = vi.fn();
    render(
      <>
        <Button loading onClick={onClick}>
          Saving
        </Button>
        <Button disabled variant="secondary">
          Locked
        </Button>
      </>
    );

    const loadingBtn = screen.getByRole('button', { name: /saving/i });
    expect(loadingBtn).toBeDisabled();
    expect(loadingBtn).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: /locked/i })).toBeDisabled();
  });

  it('renders Badge, Card, RatingSummary, Input error, and Select', () => {
    render(
      <Card>
        <Badge variant="success" dot>
          Verified Seller
        </Badge>
        <RatingSummary rating={4.9} reviewCount={128} />
        <Input label="Email" error="Valid email required" />
        <Select
          label="Currency"
          options={[
            { value: 'USD', label: 'USD $' },
            { value: 'EUR', label: 'EUR €' },
          ]}
        />
      </Card>
    );

    expect(screen.getByText('Verified Seller')).toBeInTheDocument();
    expect(screen.getByText('4.9')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Valid email required');
    expect(screen.getByLabelText('Currency')).toHaveValue('USD');
  });

  it('falls back to ProductVisual when image fails or src is missing', () => {
    render(
      <>
        <FallbackImage src="/images/products/missing.png" alt="Missing product" fallbackKind="lamp" />
        <FallbackImage alt="No source product" fallbackKind="headphones" />
      </>
    );

    const brokenImg = screen.getByAltText('Missing product');
    fireEvent.error(brokenImg);

    expect(screen.getByRole('img', { name: 'Missing product' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'No source product' })).toBeInTheDocument();
  });

  it('supports Drawer, Modal, and Pagination interactions', () => {
    const onDrawerClose = vi.fn();
    const onModalClose = vi.fn();
    const onPageChange = vi.fn();

    render(
      <>
        <Drawer open onClose={onDrawerClose} title="Demo Cart">
          <p>Drawer body</p>
        </Drawer>
        <Modal open onClose={onModalClose} title="Confirm Demo Order">
          <p>Modal body</p>
        </Modal>
        <Pagination currentPage={1} totalPages={3} onPageChange={onPageChange} />
      </>
    );

    fireEvent.click(screen.getByLabelText('Close Demo Cart'));
    expect(onDrawerClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Close Confirm Demo Order'));
    expect(onModalClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: '2' }));
    expect(onPageChange).toHaveBeenCalledWith(2);

    render(<Pagination currentPage={10} totalPages={25} onPageChange={onPageChange} />);
    expect(screen.getByRole('button', { name: '25' })).toBeInTheDocument();
  });
});
