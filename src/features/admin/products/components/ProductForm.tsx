import { revalidateLogic, useForm } from '@tanstack/react-form'
import { Loader2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { FormAlert, LabeledField } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { FieldGroup } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ROUTES } from '@/constants/routes'
import type { Product } from '@/features/shared/products/api/productsSchema'
import { useProduct } from '@/features/shared/products/hooks/useProduct'
import { getErrorMessage } from '@/services/api'
import { EMPTY_PRODUCT_FORM, toProductBody, toProductFormValues } from '../products'
import { productFormSchema } from '../api/productsSchema'
import { useCreateProduct } from '../hooks/useCreateProduct'
import { useUpdateProduct } from '../hooks/useUpdateProduct'

type ProductFormProps = Readonly<{ product?: Product }>

export function ProductForm({ product }: ProductFormProps) {
  const navigate = useNavigate()
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct()
  const save = product ? updateProduct : createProduct

  function done(message: string) {
    toast.success(message)
    void navigate(ROUTES.admin.products)
  }

  const form = useForm({
    defaultValues: product ? toProductFormValues(product) : EMPTY_PRODUCT_FORM,
    // Check everything on submit, then re-check each change while the user fixes it.
    validationLogic: revalidateLogic(),
    validators: { onDynamic: productFormSchema },
    onSubmit: ({ value }) => {
      const body = toProductBody(productFormSchema.parse(value))
      if (product) updateProduct.mutate({ id: product.id, body }, { onSuccess: () => done('Product updated') })
      else createProduct.mutate(body, { onSuccess: () => done('Product added') })
    },
  })

  return (
    <Card className="max-w-2xl">
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        <CardContent>
          <FieldGroup>
            {save.isError && <FormAlert>{getErrorMessage(save.error)}</FormAlert>}

            <form.Field name="title">
              {(field) => (
                <LabeledField name={field.name} label="Title" errors={field.state.meta.errors}>
                  <Input
                    id={field.name}
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={!field.state.meta.isValid}
                  />
                </LabeledField>
              )}
            </form.Field>

            <form.Field name="description">
              {(field) => (
                <LabeledField name={field.name} label="Description" errors={field.state.meta.errors}>
                  <Textarea
                    id={field.name}
                    rows={4}
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={!field.state.meta.isValid}
                  />
                </LabeledField>
              )}
            </form.Field>

            <form.Field name="category">
              {(field) => (
                <LabeledField
                  name={field.name}
                  label="Category"
                  description="For example: beauty, groceries, kitchen."
                  errors={field.state.meta.errors}
                >
                  <Input
                    id={field.name}
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={!field.state.meta.isValid}
                  />
                </LabeledField>
              )}
            </form.Field>

            <div className="grid gap-6 sm:grid-cols-2">
              <form.Field name="price">
                {(field) => (
                  <LabeledField name={field.name} label="Price ($)" errors={field.state.meta.errors}>
                    <Input
                      id={field.name}
                      inputMode="decimal"
                      placeholder="9.99"
                      value={field.state.value}
                      onChange={(event) => field.handleChange(event.target.value)}
                      onBlur={field.handleBlur}
                      aria-invalid={!field.state.meta.isValid}
                    />
                  </LabeledField>
                )}
              </form.Field>

              <form.Field name="stock">
                {(field) => (
                  <LabeledField name={field.name} label="Stock" errors={field.state.meta.errors}>
                    <Input
                      id={field.name}
                      inputMode="numeric"
                      placeholder="25"
                      value={field.state.value}
                      onChange={(event) => field.handleChange(event.target.value)}
                      onBlur={field.handleBlur}
                      aria-invalid={!field.state.meta.isValid}
                    />
                  </LabeledField>
                )}
              </form.Field>
            </div>

            <form.Field name="thumbnail">
              {(field) => (
                <LabeledField name={field.name} label="Image URL" errors={field.state.meta.errors}>
                  <Input
                    id={field.name}
                    type="url"
                    placeholder="https://…"
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={!field.state.meta.isValid}
                  />
                </LabeledField>
              )}
            </form.Field>
          </FieldGroup>
        </CardContent>

        <CardFooter className="justify-end gap-2">
          <Button variant="ghost" asChild>
            <Link to={ROUTES.admin.products}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending && <Loader2 data-icon="inline-start" className="animate-spin" />}
            {product ? 'Save changes' : 'Add product'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}

type EditProductFormProps = Readonly<{ id: number }>

// The form needs the product before it starts (its default values are read once).
export function EditProductForm({ id }: EditProductFormProps) {
  const { data: product, error, isPending } = useProduct(id)

  if (isPending) return <Skeleton className="h-[36rem] max-w-2xl rounded-xl" />
  if (!product) return <FormAlert>{getErrorMessage(error)}</FormAlert>
  return <ProductForm product={product} />
}
