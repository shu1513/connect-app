/**
 * The founder's own pages are English and stay laid out from the left, whatever language his account has
 * (plans/171-the-app-in-your-language/06-arabic-from-the-right.md, rule 2). The wrapper only says so: it draws
 * no box of its own (`contents`), so every page stands exactly as it did without it. Each page still asks by
 * itself who is looking (`requireAdmin`); nothing is checked here.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div dir="ltr" lang="en" className="contents">
      {children}
    </div>
  );
}
