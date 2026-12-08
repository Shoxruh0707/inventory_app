'use client';

import { BarChart3, Package, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState } from 'react';

export default function InventoryPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState([]);

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Compact Header */}
      <div className="border-b border-slate-200 bg-white shadow-sm">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex-1">
              <h1 className="text-xl font-bold text-slate-900">Inventory</h1>
              <p className="text-xs text-slate-600">Manage shoe products and stock</p>
            </div>
            
            {/* Action Buttons - Horizontal */}
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm"
                className="flex items-center gap-1.5 whitespace-nowrap"
              >
                <BarChart3 className="w-4 h-4" />
                <span className="hidden sm:inline">Analytics</span>
              </Button>
              
              <Button 
                size="sm"
                className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 whitespace-nowrap"
              >
                <Package className="w-4 h-4" />
                <span className="hidden sm:inline">Sold</span>
              </Button>
              
              <Button 
                size="sm"
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Add</span>
              </Button>
            </div>
          </div>

          {/* Compact Search Bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Art No, Product Name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>
      </div>

      {/* Empty State */}
      {products.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-180px)] px-4 py-8">
          <div className="bg-white rounded-2xl border-2 border-dashed border-slate-300 p-8 md:p-12 text-center max-w-md w-full">
            <div className="mb-4 flex justify-center">
              <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center">
                <Package className="w-8 h-8 text-slate-400" />
              </div>
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mb-2">No products yet</h2>
            <p className="text-sm text-slate-600 mb-6">
              Start building your inventory by adding your first product
            </p>
            <Button 
              className="w-full bg-blue-600 hover:bg-blue-700 flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add First Product
            </Button>
          </div>
        </div>
      ) : (
        <div className="p-4 md:p-6">
          {/* Products Grid will go here */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Product cards will be rendered here */}
          </div>
        </div>
      )}
    </main>
  );
}
