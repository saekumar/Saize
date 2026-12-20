import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TakeGrid } from "@/components/saize/takes";
import { takes, takesByDay } from "@/lib/mock-data";

export default function LibraryPage() {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="flex flex-col gap-6 px-8 py-8">
        <header className="flex items-end justify-between">
          <div className="flex flex-col gap-1.5">
            <h1 className="display-type text-[32px] leading-none">Library</h1>
            <p className="text-sm text-muted-foreground">{takes.length} takes · kept for 30 days</p>
          </div>
          <div className="flex items-center gap-3">
            <Tabs defaultValue="all">
              <TabsList className="h-9 rounded-[10px] border bg-transparent p-[3px]">
                <TabsTrigger value="all" className="rounded-[7px] px-3 text-[13px]">
                  All
                </TabsTrigger>
                <TabsTrigger value="favorites" className="rounded-[7px] px-3 text-[13px]">
                  Favorites
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <Button
              variant="brand"
              nativeButton={false}
              render={<Link href="/create" />}
              className="h-9 gap-1.5 rounded-[10px] px-3.5 text-[13px]"
            >
              <PlusIcon className="size-3.5" />
              New video
            </Button>
          </div>
        </header>
        <TakeGrid groups={takesByDay()} columns={5} />
      </div>
    </div>
  );
}
