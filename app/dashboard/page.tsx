import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardHeader } from "@/components/ui/card";
import { someAuthenticatedAction } from "@/server/auth";
import React from "react";

async function Dashboard() {
  const session = await someAuthenticatedAction();

  console.log(session?.user?.image);
  return (
    <div className="grid h-screen place-items-center">
      <Card className="w-[400px]">
        <CardHeader className="flex items-center gap-2 text-2xl">
          <Avatar className="size-12 rounded-full">
            <AvatarImage
              src={session!.user!.image!}
              alt={session!.user!.name!}
            />

            <AvatarFallback>{session!.user!.name!}</AvatarFallback>
          </Avatar>
          {session?.user.name}
        </CardHeader>
      </Card>
    </div>
  );
}

export default Dashboard;
