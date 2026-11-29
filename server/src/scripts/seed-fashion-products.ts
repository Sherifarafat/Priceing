import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const DEMO_CATEGORIES = [
  { key: 'electronics', name: 'إلكترونيات' },
  { key: 'appliances', name: 'أجهزة منزلية' },
  { key: 'fashion_sport', name: 'أزياء ورياضة' },
  { key: 'care', name: 'العناية والمنزل' },
]

const DEMO_PRODUCTS = [
  {
    categoryKey: 'care',
    name: 'منظف ملابس عضوي 2.2 لتر',
    barcode: '6220050010011',
    price: 340,
    stocks: 32,
    description: 'منظف ملابس نباتي عضوي 100% بالزيوت العطرية الطبيعية (2.2 لتر)',
    imageUrl: '/products/pin-1-1071223461402700961.jpg',
  },
  {
    categoryKey: 'electronics',
    name: 'سماعة رأس لاسلكية مودرن',
    barcode: '6220050010028',
    price: 3450,
    stocks: 18,
    description: 'سماعة رأس بتصميم صناعي عصري وعزل ضوضاء ووسائد قماشية مريحة',
    imageUrl: '/products/pin-2-406731410121709327.jpg',
  },
  {
    categoryKey: 'care',
    name: 'معقم يدين محمول Sandstone',
    barcode: '6220050010035',
    price: 290,
    stocks: 45,
    description: 'بخاخ معقم ومرطب لليدين بتصميم محمول أنيق مع علاقة تعليق',
    imageUrl: '/products/pin-3-557320522660734411.jpg',
  },
  {
    categoryKey: 'fashion_sport',
    name: 'كيتل بيل ديزاين Kayden',
    barcode: '6220050010042',
    price: 1250,
    stocks: 15,
    description: 'وزن رياضي كيتل بيل بمقبض كروم مصقول وهيكل مطفي فاخر',
    imageUrl: '/products/pin-4-309763280638677602.jpg',
  },
  {
    categoryKey: 'appliances',
    name: 'ثلاجة ميني ذكية Crownful',
    barcode: '6220050010059',
    price: 4900,
    stocks: 10,
    description: 'ثلاجة ميني مدمجة بتصميم بسيط باللون الأسود المطفي للمكتب والمنزل',
    imageUrl: '/products/pin-5-474566879505248929.jpg',
  },
  {
    categoryKey: 'appliances',
    name: 'فرن كهربائي ذكي ستانلس',
    barcode: '6220050010066',
    price: 7850,
    stocks: 8,
    description: 'فرن كهربائي مدمج وعصري بتحكم ذكي وهيكل معدني أنيق',
    imageUrl: '/products/pin-6-734227545548314302.jpg',
  },
  {
    categoryKey: 'fashion_sport',
    name: "سنيكرز نايك دينيم Levi's x Air",
    barcode: '6220050010073',
    price: 5200,
    stocks: 14,
    description: 'إصدار خاص من سنيكرز Nike Air بخامة الدينيم الأزرق وتفاصيل Levi’s',
    imageUrl: '/products/pin-7-1107885577094288768.jpg',
  },
]

async function main() {
  const merchants = await prisma.merchant.findMany({
    select: { id: true, name: true },
  })

  if (merchants.length === 0) {
    console.log('⚠️ No merchants found in DB.')
    return
  }

  for (const merchant of merchants) {
    console.log(`🔄 Updating Pinterest demo products for merchant: ${merchant.name} (${merchant.id})`)

    const deletedProducts = await prisma.product.deleteMany({
      where: { merchantId: merchant.id },
    })
    const deletedCategories = await prisma.category.deleteMany({
      where: { merchantId: merchant.id },
    })

    const catMap = new Map<string, string>()
    for (const c of DEMO_CATEGORIES) {
      const created = await prisma.category.create({
        data: {
          merchantId: merchant.id,
          name: c.name,
          branchId: null,
        },
      })
      catMap.set(c.key, created.id)
    }

    const createdProductIds: string[] = []
    for (const p of DEMO_PRODUCTS) {
      const created = await prisma.product.create({
        data: {
          merchantId: merchant.id,
          name: p.name,
          barcode: p.barcode,
          price: p.price,
          stocks: p.stocks,
          description: p.description,
          imageUrl: p.imageUrl,
          categoryId: catMap.get(p.categoryKey) || null,
          status: 'Active',
        },
      })
      createdProductIds.push(created.id)
    }

    const offers = await prisma.offer.findMany({
      where: { merchantId: merchant.id },
    })
    for (const offer of offers) {
      await prisma.offer.update({
        where: { id: offer.id },
        data: {
          productIds: JSON.stringify(createdProductIds.slice(0, 3)),
        },
      })
    }

    console.log(
      `✅ ${merchant.name}: removed ${deletedProducts.count} old products & ${deletedCategories.count} old categories → seeded ${DEMO_CATEGORIES.length} categories & ${createdProductIds.length} Pinterest products.`
    )
  }
}

main()
  .catch((err) => {
    console.error('❌ Seed failed:', err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
