<?php

// 01.04 таблица мероприятий в mariadb: название, тип, формат, даты, срок приёма заявок, статус, описание и автор

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('type');
            $table->string('format')->default('Онлайн');
            $table->string('dates');
            $table->string('application_deadline');
            $table->string('status', 40)->default('Черновик');
            $table->string('summary')->nullable();
            $table->text('description');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('events');
    }
};
