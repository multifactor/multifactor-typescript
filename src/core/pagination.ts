// Long lists come a page at a time: `?limit=` and `?cursor=`,
// answering `{ data, next_cursor }`. A list call gives a PagePromise: await it
// for one page, or iterate it with `for await` for every item, page by page.

export interface PageBody<T> {
  data: T[];
  next_cursor: string | null;
}

export class Page<T> implements PageBody<T> {
  readonly data: T[];
  readonly next_cursor: string | null;
  readonly #fetchPage: (cursor: string) => Promise<Page<T>>;

  constructor(
    body: PageBody<T>,
    fetchPage: (cursor: string) => Promise<Page<T>>
  ) {
    this.data = body.data;
    this.next_cursor = body.next_cursor;
    this.#fetchPage = fetchPage;
  }

  hasNextPage(): boolean {
    return this.next_cursor !== null && this.next_cursor !== "";
  }

  /** The next page; throws when there is none. */
  nextPage(): Promise<Page<T>> {
    if (!this.hasNextPage()) {
      return Promise.reject(new Error("This is the last page."));
    }
    return this.#fetchPage(this.next_cursor as string);
  }

  toJSON(): PageBody<T> {
    return { data: this.data, next_cursor: this.next_cursor };
  }
}

export class PagePromise<T> implements PromiseLike<Page<T>>, AsyncIterable<T> {
  readonly #first: () => Promise<Page<T>>;
  #started: Promise<Page<T>> | undefined;

  constructor(first: () => Promise<Page<T>>) {
    this.#first = first;
  }

  #page(): Promise<Page<T>> {
    this.#started ??= this.#first();
    return this.#started;
  }

  then<A = Page<T>, B = never>(
    onFulfilled?: ((page: Page<T>) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null
  ): Promise<A | B> {
    return this.#page().then(onFulfilled, onRejected);
  }

  catch<B = never>(
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null
  ): Promise<Page<T> | B> {
    return this.#page().catch(onRejected);
  }

  async *[Symbol.asyncIterator](): AsyncIterator<T> {
    let page = await this.#page();
    for (;;) {
      yield* page.data;
      if (!page.hasNextPage()) return;
      page = await page.nextPage();
    }
  }
}
