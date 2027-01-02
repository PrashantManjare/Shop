import {test,expect} from "@playwright/test";

const product={id:"part-1",name:"Sample oil filter",sku:"SAMPLE-OF-1",partNumber:"OF-001",category:"Filters",brand:"Sample Brand",vehicle:"Sample model",sizeType:"Spin-on",description:"A sample filter for catalog testing.",images:[],showPrice:true,sellingPrice:180,gstRate:18,availability:"IN_STOCK",isFeatured:true};

async function mockPublicApi(page){
  await page.route("**/api/v1/auth/me",route=>route.fulfill({status:401,json:{error:{code:"UNAUTHENTICATED",message:"Please sign in."}}}));
  await page.route("**/api/v1/public/shop",route=>route.fulfill({json:{data:{shopName:"Jamadar Motors",address:"Test address",phone:"9000000000"}}}));
  await page.route("**/api/v1/public/categories",route=>route.fulfill({json:{data:[{_id:"category-1",name:"Filters",slug:"filters"}]}}));
  await page.route("**/api/v1/public/featured-products",route=>route.fulfill({json:{data:[product]}}));
  await page.route("**/api/v1/public/products**",route=>{const url=new URL(route.request().url());if(url.pathname.endsWith("/products/part-1"))return route.fulfill({json:{data:product}});const q=url.searchParams.get("q")||"",rows=product.name.toLowerCase().includes(q.toLowerCase())?[product]:[];return route.fulfill({json:{data:rows,meta:{page:1,limit:16,total:rows.length,pages:1}}})});
}

test("catalog renders products and search uses the paginated API envelope",async({page})=>{
  await mockPublicApi(page);
  await page.goto("/products");
  await expect(page.getByRole("heading",{name:"Find your next part."})).toBeVisible();
  await expect(page.getByRole("link",{name:"Sample oil filter"})).toBeVisible();
  await page.getByPlaceholder("Search parts or vehicle").fill("unknown part");
  await expect(page.getByRole("heading",{name:"No parts found"})).toBeVisible();
  await page.getByPlaceholder("Search parts or vehicle").fill("Sample");
  await expect(page.getByRole("link",{name:"Sample oil filter"})).toBeVisible();
  await page.getByRole("link",{name:"Sample oil filter"}).first().click();
  await expect(page.getByRole("heading",{name:"Sample oil filter"})).toBeVisible();
  await expect(page.getByText("A sample filter for catalog testing.")).toBeVisible();
});

test("Admin routes redirect unauthenticated visitors to the Admin sign-in",async({page})=>{
  await mockPublicApi(page);
  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole("heading",{name:"Admin sign in"})).toBeVisible();
});
