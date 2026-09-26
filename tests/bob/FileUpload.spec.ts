import { test, expect } from '@playwright/test';
import { callArgs } from '../e2e/_helpers';

// Gap tests for FileUpload — Session 10 triage
// Covers survived mutants #4, #8, #11, #15

test.describe('FileUpload (gap tests)', () => {

  // GAP — Mutant #4: callback argument wrong (line 26)
  // onError?.('Multiple files not allowed') → onError?.(undefined)
  // Story: "onError callback fires when validation fails"
  // Existing test only checks the callback WAS called, not WHAT argument it received.
  test('onError receives "Multiple files not allowed" as its argument when multiple files dropped on single-file zone', async ({ page }) => {
    await page.goto('/?component=FileUpload&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // Simulate dropping 2 files via the dataTransfer API (the input is single-file so
    // setInputFiles with multiple items would be rejected by the browser).
    const dropZone = page.locator('[data-testid="drop-zone"]');
    await dropZone.evaluate((el) => {
      const dt = new DataTransfer();
      dt.items.add(new File(['a'], 'file1.txt', { type: 'text/plain' }));
      dt.items.add(new File(['b'], 'file2.txt', { type: 'text/plain' }));
      const dropEvent = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt });
      el.dispatchEvent(dropEvent);
    });
    const calls = await callArgs(page, 'onError');
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0][0]).toBe('Multiple files not allowed');
  });

  // GAP — Mutant #8: callback argument wrong (line 34)
  // onError?.(`File size exceeds ${maxSize} bytes`) → onError?.(undefined)
  // Story: "Shows error message when file too large"
  // Existing test checks DOM text but not the onError argument.
  test('onError receives the file-size error message string when file is too large', async ({ page }) => {
    await page.goto('/?component=FileUpload&variant=limited');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // limited fixture: maxSize=16 bytes; upload a 17-byte file
    const input = page.locator('[data-testid="file-input"]');
    await input.setInputFiles([
      { name: 'big.txt', mimeType: 'text/plain', buffer: Buffer.from('12345678901234567') } // 17 bytes
    ]);
    const calls = await callArgs(page, 'onError');
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0][0]).toBe('File size exceeds 16 bytes');
  });

  // GAP — Mutant #11: callback argument wrong (line 48)
  // onUpload(fileArray) → onUpload(undefined)
  // Story: "File input accepts files and triggers onUpload"
  // Existing test checks onUpload was called but not what it received.
  test('onUpload is called with the actual file array', async ({ page }) => {
    await page.goto('/?component=FileUpload&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    const input = page.locator('[data-testid="file-input"]');
    await input.setInputFiles([
      { name: 'hello.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }
    ]);
    const calls = await callArgs(page, 'onUpload');
    expect(calls.length).toBeGreaterThan(0);
    // First argument should be a non-null array-like object (FileList serialises as object)
    expect(calls[0][0]).not.toBeNull();
    expect(calls[0][0]).not.toBeUndefined();
  });

  // GAP — Mutant #15: handler removed (line 84)
  // onDragLeave={handleDragLeave} → onDragLeave={undefined}
  // Story: "Drop zone shows visual feedback when dragging over"
  // Existing test verifies 'dragging' class is ADDED on dragover but never checks it is REMOVED on dragleave.
  test('Drop zone loses the "dragging" class when the drag leaves', async ({ page }) => {
    await page.goto('/?component=FileUpload&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    const dropZone = page.locator('[data-testid="drop-zone"]');

    // Trigger dragover to add the class
    await dropZone.dispatchEvent('dragover', { bubbles: true, cancelable: true });
    await expect(dropZone).toHaveClass(/\bdragging\b/);

    // Trigger dragleave to remove the class
    await dropZone.dispatchEvent('dragleave', { bubbles: true });
    await expect(dropZone).not.toHaveClass(/\bdragging\b/);
  });
});
