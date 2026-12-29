export interface CategoryNominee {
    id: string,
    clip?: string,
}

export interface Category {
    id: string;
    name: string;
    isEventsCategory?: boolean;
    /** Interna: no es votable ni mostrable públicamente (solo admin). */
    isInternal?: boolean;
    nominees: CategoryNominee[];
}

export interface Vote {
    nomineeId: string;
    categoryId: string;
}